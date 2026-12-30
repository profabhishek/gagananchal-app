<?php

namespace Tests\Feature;

use App\Models\Issue;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class GagananchalFlowTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        return User::factory()->create();
    }

    public function test_guests_are_sent_to_login(): void
    {
        $this->get('/admin/issues')->assertRedirect('/admin/login');
        $this->get('/admin/login')->assertOk()->assertSee('Log in');
    }

    public function test_full_issue_lifecycle_and_api(): void
    {
        Storage::fake('issues');
        $admin = $this->admin();

        // Create
        $this->actingAs($admin)->post('/admin/issues', [
            'title' => 'Gagananchal Vol-49 Issue 4 (July-August) 2026',
            'volume' => 49, 'issue_no' => '4', 'period' => 'July-August', 'year' => 2026,
        ])->assertRedirect();
        $issue = Issue::firstOrFail();
        $this->assertSame(202607, $issue->sort_order);
        $this->assertSame('draft', $issue->status);

        // Not visible in the API yet
        $this->getJson('/api/v1/issues')->assertOk()->assertJsonCount(0, 'data');

        // Edit page renders with the converter
        $this->actingAs($admin)->get("/admin/issues/{$issue->id}/edit")->assertOk()->assertSee('Convert chosen PDF');

        // Upload 2 pages (as the browser converter does)
        foreach ([1, 2] as $n) {
            $this->actingAs($admin)->post("/admin/issues/{$issue->id}/pages", [
                'page_no' => $n, 'width' => 1600, 'height' => 2070,
                'image' => UploadedFile::fake()->image("p$n.jpg", 160, 207),
                'thumb' => UploadedFile::fake()->image("t$n.jpg", 32, 41),
            ])->assertOk()->assertJson(['ok' => true]);
        }
        $this->actingAs($admin)->getJson("/admin/issues/{$issue->id}/pages")->assertJson(['pages' => [1, 2]]);

        // Finalize with a missing page is refused
        $this->actingAs($admin)->post("/admin/issues/{$issue->id}/pages/finalize", [
            'total_pages' => 3, 'cover' => UploadedFile::fake()->image('c.jpg', 72, 93),
        ], ['Accept' => 'application/json'])->assertStatus(422)->assertJson(['missing' => [3]]);

        $this->actingAs($admin)->post("/admin/issues/{$issue->id}/pages/finalize", [
            'total_pages' => 2, 'cover' => UploadedFile::fake()->image('c.jpg', 72, 93),
        ])->assertOk();
        $issue->refresh();
        $this->assertSame('ready', $issue->status);
        $this->assertSame(2, $issue->page_count);
        Storage::disk('issues')->assertExists($issue->cover_path);

        // Publish (push disabled in tests → still publishes)
        $this->actingAs($admin)->post("/admin/issues/{$issue->id}/publish", ['notify' => 1])->assertRedirect();
        $this->assertSame('published', $issue->fresh()->status);

        // Public API
        $this->getJson('/api/v1/issues')->assertOk()
            ->assertJsonPath('data.0.id', $issue->id)
            ->assertJsonPath('data.0.volume', 49)
            ->assertJsonPath('data.0.page_count', 2);
        $this->getJson('/api/v1/issues?year=2025')->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/issues?volume=49&q=July')->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/filters')->assertJson(['years' => [2026], 'volumes' => [49]]);
        $show = $this->getJson("/api/v1/issues/{$issue->id}")->assertOk()->assertJsonCount(2, 'data.pages');
        $this->assertStringContainsString('/'.$issue->id.'/p001-', $show->json('data.pages.0.image'));

        // Hide again
        $this->actingAs($admin)->post("/admin/issues/{$issue->id}/unpublish");
        $this->getJson("/api/v1/issues/{$issue->id}")->assertNotFound();

        // Delete removes files
        $this->actingAs($admin)->delete("/admin/issues/{$issue->id}")->assertRedirect('/admin/issues');
        Storage::disk('issues')->assertMissing($issue->cover_path);
    }

    public function test_import_creates_parsed_drafts_and_skips_duplicates(): void
    {
        $admin = $this->admin();
        $rows = [
            ['title' => 'Gagananchal Vol-49 Issue 2-3 (March-June) 2026', 'released' => '18/08/2026', 'volume' => '49',
                'url' => 'https://iccr.gov.in/sites/default/files/2026-08/a.pdf'],
            ['title' => "Gagananchal special issue 'Hindi abroad'", 'released' => '29/10/2024', 'volume' => '',
                'url' => 'https://iccr.gov.in/sites/default/files/2024-10/b.pdf'],
            ['title' => 'Evil', 'released' => null, 'volume' => null, 'url' => 'https://example.com/x.pdf'],
        ];

        $this->actingAs($admin)->postJson('/admin/import', ['rows' => $rows])->assertJson(['created' => 2, 'skipped' => 1]);
        $this->actingAs($admin)->postJson('/admin/import', ['rows' => $rows])->assertJson(['created' => 0, 'skipped' => 3]);

        $first = Issue::where('volume', 49)->firstOrFail();
        $this->assertSame('2-3', $first->issue_no);
        $this->assertSame('March-June', $first->period);
        $this->assertTrue(Issue::where('is_special', true)->exists());
        $this->actingAs($admin)->get('/admin/import')->assertOk()->assertSee('Continue the import');

        // one issue at a time is shown in the app, once converted
        $this->actingAs($admin)->postJson("/admin/import/{$first->id}/publish")->assertStatus(422);
        $first->update(['page_count' => 5, 'status' => 'ready']);
        $this->actingAs($admin)->postJson("/admin/import/{$first->id}/publish")->assertOk();
        $this->assertTrue($first->fresh()->isPublished());
    }

    /** Every title on the website on 24 December 2026. */
    public function test_import_of_the_whole_website_list(): void
    {
        $list = json_decode(file_get_contents(base_path('tests/fixtures/website-issues.json')), true);
        $this->assertCount(56, $list);
        // two of them were added by hand before, one not converted yet
        Issue::create(['title' => 'Gagananchal', 'period' => 'March-June', 'year' => 2026, 'volume' => 49, 'issue_no' => '2-3', 'page_count' => 200, 'status' => 'published']);
        $half = Issue::create(['title' => 'Jan', 'period' => 'January-February', 'year' => 2026, 'page_count' => 0]);

        $rows = array_map(fn ($r, $i) => ['title' => $r[0], 'released' => $r[1], 'volume' => $r[2], 'url' => "https://iccr.gov.in/sites/default/files/$i.pdf"], $list, array_keys($list));
        $this->actingAs($this->admin())->postJson('/admin/import', ['rows' => $rows])->assertOk()
            ->assertJson(['created' => 54, 'skipped' => 2])->assertJsonCount(55, 'pending');
        $this->assertNotNull($half->fresh()->source_url);

        $got = Issue::whereNotNull('source_url')->where('title', '!=', 'Jan')->get()->keyBy('title');
        foreach ($list as $i => [$title, , , $period, $year, $volume, $no]) {
            if ($i > 1) {
                $x = $got[$title];
                $this->assertSame([$period, $year, $volume, $no], [$x->period, $x->year, $x->volume, $x->issue_no], $title);
            }
        }
        // newest first, as on the website (the special issue has only its release date)
        $order = Issue::whereNotNull('source_url')->where('title', '!=', 'Jan')->where('is_special', false)->newestFirst()->pluck('sort_order')->all();
        $this->assertSame(202509, $order[0]);
        $this->assertSame(201307, end($order));
        $this->assertNotContains(0, $order);
    }

    public function test_proxy_only_allows_iccr(): void
    {
        $this->actingAs($this->admin())
            ->getJson('/admin/proxy?url='.urlencode('https://example.com/a.pdf'))
            ->assertStatus(422);
    }

    public function test_device_registration_validates_token(): void
    {
        $this->postJson('/api/v1/devices', ['push_token' => 'nonsense'])->assertStatus(422);
        $this->postJson('/api/v1/devices', ['push_token' => 'ExponentPushToken[abc123XYZ]', 'platform' => 'android', 'locale' => 'hi'])->assertOk();
        $this->assertDatabaseCount('devices', 1);
    }

    /** Apache's cache on the ICCR server mixes up our addresses, so it must never store a reply. */
    public function test_no_reply_may_be_stored_by_the_servers_cache(): void
    {
        $issue = Issue::create(['title' => 'A', 'status' => 'published', 'page_count' => 1]);
        foreach (['/api/v1/issues', "/api/v1/issues/{$issue->id}", '/api/v1/issues/999', '/api/v1/filters', '/api/v1/institutions', '/api/v1/contributions/config',
            '/api/v1/feedback/issues', "/api/v1/issues/{$issue->id}/social", "/api/v1/issues/{$issue->id}/comments", "/read/{$issue->id}", '/account-deletion', '/admin/login'] as $url) {
            $cc = (string) $this->get($url, ['Accept' => 'application/json'])->headers->get('Cache-Control');
            $this->assertStringContainsString('no-store', $cc, $url);
            $this->assertStringNotContainsString('public', $cc, $url);
        }
    }

    public function test_admin_redirects_are_full_urls(): void
    {
        // Route::redirect() sends a bare "/admin/issues", which drops the /gagananchal-app folder
        // on the live site. Redirects must be full URLs built from APP_URL.
        $res = $this->actingAs($this->admin())->get('/admin');
        $res->assertRedirect(route('admin.issues.index'));
        $this->assertStringStartsWith('http', $res->headers->get('Location'));

        $res = $this->get('/');
        $this->assertStringStartsWith('http', $res->headers->get('Location'));
    }
}
