<?php

namespace Tests\Feature;

use App\Models\AppUser;
use App\Models\Contribution;
use App\Models\ContributionPeriod;
use App\Models\ContributionTopic;
use App\Models\Device;
use App\Models\Feedback;
use App\Models\Issue;
use App\Models\IssueComment;
use App\Models\IssuePage;
use App\Models\User;
use App\Support\Phone;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class InteractionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2027-03-10 06:00:00');
    }

    private function reader(string $name = 'Anna', array $extra = []): array
    {
        $u = AppUser::create(['name' => $name, 'email' => strtolower($name).'@example.com', 'login_method' => 'email'] + $extra);

        return [$u, ['Authorization' => 'Bearer '.$u->createToken('t')->plainTextToken]];
    }

    private function issue(array $extra = []): Issue
    {
        return Issue::create($extra + ['title' => 'Issue', 'status' => 'published', 'page_count' => 1, 'published_at' => now()]);
    }

    /** Each request in one test must log in afresh. */
    private function as(array $headers): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withHeaders($headers);
    }

    private function openPeriod(): ContributionPeriod
    {
        return ContributionPeriod::create(['year' => 2027, 'start_month' => 3, 'is_open' => true]);
    }

    private function mailedCode(): string
    {
        $m = app('mailer')->getSymfonyTransport()->messages()->last();
        preg_match('/\b(\d{6})\b/', $m->getOriginalMessage()->getSubject(), $x);

        return $x[1];
    }

    public function test_phone_numbers_of_any_country(): void
    {
        $this->assertSame('919876543210', Phone::normalize('IN', '+91 98765-43210'));
        $this->assertSame('919876543210', Phone::normalize('IN', '09876543210'));
        $this->assertSame('919198765432', Phone::normalize('IN', '9198765432'));
        $this->assertNull(Phone::normalize('IN', '1234567890'));
        $this->assertSame('4915112345678', Phone::normalize('DE', '0151 12345678'));
        $this->assertSame('4915112345678', Phone::normalize('DE', '+49 151 12345678'));
        $this->assertSame('12025550123', Phone::normalize('US', '(202) 555-0123'));
        $this->assertNull(Phone::normalize('US', '555'));
        $this->assertNull(Phone::normalize('ZZ', '9876543210'));
    }

    public function test_login_by_email_from_older_apps_keeps_the_number(): void
    {
        $this->postJson('/api/v1/auth/otp/send', ['phone' => '15112345678', 'country' => 'DE'])->assertStatus(422)->assertJson(['code' => 'use_email']);
        $this->postJson('/api/v1/auth/email/send', ['email' => ' Hans@Example.com '])->assertOk()->assertJson(['email' => 'hans@example.com']);
        $code = $this->mailedCode();
        $this->postJson('/api/v1/auth/email/verify', ['email' => 'hans@example.com', 'otp' => $code === '000000' ? '111111' : '000000'])->assertStatus(422);
        $this->postJson('/api/v1/auth/email/verify', ['email' => 'hans@example.com', 'otp' => $code, 'phone' => '015112345678', 'country' => 'DE'])
            ->assertOk()->assertJsonPath('user.phone', '+4915112345678')->assertJsonPath('user.login_method', 'email');
        $this->postJson('/api/v1/auth/email/verify', ['email' => 'hans@example.com', 'otp' => $code])->assertStatus(422); // once only
        $this->assertSame(1, AppUser::count());
        $this->assertNull(AppUser::first()->phone); // an unchecked number can never be used to log in
    }

    public function test_review_login_by_email_and_its_limit(): void
    {
        config(['gagananchal.otp.test_email' => 'Review@iccr.gov.in', 'gagananchal.otp.test_code' => '482913']);
        $this->postJson('/api/v1/auth/email/send', ['email' => 'review@iccr.gov.in'])->assertOk();
        $this->postJson('/api/v1/auth/email/verify', ['email' => 'review@iccr.gov.in', 'otp' => '482913'])->assertOk();
        config(['gagananchal.otp.test_code' => null]);
        $this->postJson('/api/v1/auth/email/verify', ['email' => 'review@iccr.gov.in', 'otp' => '482913'])->assertStatus(422);
    }

    public function test_email_is_refused_on_live_server_without_smtp(): void
    {
        $this->app['env'] = 'production';
        config(['mail.default' => 'log']);
        $this->postJson('/api/v1/auth/email/send', ['email' => 'x@example.com'])->assertStatus(503);
    }

    public function test_likes(): void
    {
        $issue = $this->issue();
        [, $h] = $this->reader();
        $this->postJson("/api/v1/issues/{$issue->id}/like")->assertStatus(401);
        $this->as($h)->postJson("/api/v1/issues/{$issue->id}/like")->assertOk()->assertJson(['likes' => 1, 'liked' => true]);
        $this->as($h)->postJson("/api/v1/issues/{$issue->id}/like")->assertOk()->assertJson(['likes' => 1]);
        $this->as(['Authorization' => ''])->getJson("/api/v1/issues/{$issue->id}/social")->assertOk()->assertJson(['likes' => 1, 'liked' => false]);
        $this->getJson('/api/v1/issues')->assertOk()->assertJsonPath('data.0.likes', 1);
        $this->as($h)->deleteJson("/api/v1/issues/{$issue->id}/like")->assertOk()->assertJson(['likes' => 0, 'liked' => false]);
    }

    public function test_comments_filter_report_block_and_delete(): void
    {
        $issue = $this->issue();
        [$a, $ha] = $this->reader('Anna');
        [$b, $hb] = $this->reader('Boris');
        [, $hc] = $this->reader('Carla');
        [, $hd] = $this->reader('Dina');
        $url = "/api/v1/issues/{$issue->id}/comments";

        $this->as($ha)->postJson($url, ['body' => 'see http://spam.example'])->assertStatus(422)->assertJson(['code' => 'not_allowed']);
        $this->as($ha)->postJson($url, ['body' => 'तुम हरामी हो'])->assertStatus(422);
        $this->as($ha)->postJson($url, ['body' => "  \n "])->assertStatus(422);
        // an ordinary sentence with a dot and no space is not a link
        $id = $this->as($ha)->postJson($url, ['body' => "बहुत सुंदर अंक।\n\n\n\nधन्यवाद."])->assertStatus(201)->assertJsonPath('comment.body', "बहुत सुंदर अंक।\n\nधन्यवाद.")->json('comment.id');

        $this->as($hb)->getJson($url)->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.mine', false)->assertJsonPath('data.0.name', 'Anna');
        $this->as($hb)->deleteJson("/api/v1/comments/$id")->assertStatus(403);

        // blocking hides it only for that reader
        $this->as($hb)->postJson("/api/v1/users/{$a->id}/block")->assertOk();
        $this->as($hb)->getJson($url)->assertJsonCount(0, 'data');
        $this->as($hc)->getJson($url)->assertJsonCount(1, 'data');
        $this->as($hb)->getJson('/api/v1/me/blocks')->assertJsonPath('data.0.name', 'Anna');
        $this->as($hb)->deleteJson("/api/v1/users/{$a->id}/block")->assertOk();
        $this->as($hb)->getJson($url)->assertJsonCount(1, 'data');

        // the same reader reporting twice counts once; the third reader hides it
        $this->as($hb)->postJson("/api/v1/comments/$id/report", ['reason' => 'abuse'])->assertOk();
        $this->as($hb)->postJson("/api/v1/comments/$id/report", ['reason' => 'spam'])->assertOk();
        $this->as($hc)->postJson("/api/v1/comments/$id/report", ['reason' => 'abuse'])->assertOk();
        $this->as($hb)->getJson($url)->assertJsonCount(1, 'data');
        $this->as($hd)->postJson("/api/v1/comments/$id/report", ['reason' => 'abuse'])->assertOk();
        $this->as($hb)->getJson($url)->assertJsonCount(0, 'data');

        // the admin keeps it: visible again
        $admin = User::factory()->create();
        $this->actingAs($admin)->get('/admin/comments?show=reported')->assertOk()->assertSee('बहुत सुंदर');
        $this->actingAs($admin)->post("/admin/comments/$id/keep")->assertRedirect();
        $this->assertSame('visible', IssueComment::find($id)->status);
        // and blocks the reader
        $this->actingAs($admin)->post("/admin/comments/reader/{$a->id}/toggle")->assertRedirect();
        $this->assertSame('hidden', IssueComment::find($id)->status);
        $this->as($ha)->postJson($url, ['body' => 'again'])->assertStatus(403);

        $this->as($ha)->deleteJson("/api/v1/comments/$id")->assertOk();
        $this->assertSame(0, IssueComment::count());
    }

    public function test_name_is_needed_before_commenting(): void
    {
        $issue = $this->issue();
        [$u, $h] = $this->reader();
        $u->update(['name' => null]);
        $this->as($h)->postJson("/api/v1/issues/{$issue->id}/comments", ['body' => 'hello'])->assertStatus(422)->assertJson(['code' => 'name_needed']);
    }

    public function test_smriti_entries_are_separate_from_issues(): void
    {
        $this->issue(['title' => 'Normal', 'year' => 2026]);
        $s = $this->issue(['title' => 'Atal poem', 'section' => 'atal_kavita', 'author' => 'अटल बिहारी वाजपेयी', 'year' => 1999]);
        $this->getJson('/api/v1/issues')->assertJsonCount(1, 'data')->assertJsonPath('data.0.title', 'Normal');
        $this->getJson('/api/v1/filters')->assertJsonPath('years', [2026]);
        $this->getJson('/api/v1/issues?section=smriti')->assertJsonCount(1, 'data')->assertJsonPath('data.0.section', 'atal_kavita');
        $this->getJson('/api/v1/issues?section=videshi_kalam')->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/issues?section=nope')->assertStatus(422);
        $this->getJson("/api/v1/issues/{$s->id}")->assertOk()->assertJsonPath('data.author', 'अटल बिहारी वाजपेयी');
        $this->get("/read/{$s->id}")->assertOk()->assertSee('gagananchal://issue/'.$s->id, false);

        $admin = User::factory()->create();
        $this->actingAs($admin)->get('/admin/issues')->assertOk()->assertSee('Normal')->assertDontSee('Atal poem');
        $this->actingAs($admin)->get('/admin/issues?section=smriti')->assertOk()->assertSee('Atal poem')->assertDontSee('>Normal<', false);
        $this->actingAs($admin)->get('/admin/issues/create?section=atal_kavita')->assertRedirect('/admin/smriti/add?section=atal_kavita');
        $this->actingAs($admin)->post('/admin/issues', ['title' => 'New', 'section' => 'pravasi_kalam', 'author' => 'X'])->assertRedirect();
        $this->assertSame('pravasi_kalam', Issue::latest('id')->first()->section);
        $this->actingAs($admin)->get('/admin/issues/'.$s->id.'/edit')->assertOk();
    }

    public function test_smriti_entry_from_pages_of_an_issue(): void
    {
        Storage::fake('issues');
        $src = $this->issue(['title' => "Special issue 'Hindi abroad'", 'year' => 2024, 'is_special' => true, 'page_count' => 5]);
        for ($n = 1; $n <= 5; $n++) {
            Storage::disk('issues')->put("{$src->id}/p$n.webp", "image $n");
            Storage::disk('issues')->put("{$src->id}/t$n.webp", "thumb $n");
            IssuePage::create(['issue_id' => $src->id, 'page_no' => $n, 'image_path' => "{$src->id}/p$n.webp", 'thumb_path' => "{$src->id}/t$n.webp", 'width' => 100, 'height' => 140]);
        }
        $this->get('/admin/smriti/add')->assertRedirect('/admin/login');
        $this->actingAs(User::factory()->create());
        $this->get('/admin/smriti/add?section=pravasi_kalam')->assertOk()->assertSee('Hindi abroad')->assertSee('फ़ीजी');

        $entry = ['section' => 'pravasi_kalam', 'country' => 'FJ', 'author' => 'Subashni Lata Kumar', 'author_hi' => 'सुभाषिनी लता कुमार', 'year' => 2024, 'is_special' => true, 'source_title' => 'विदेश में हिंदी'];
        $id = $this->postJson('/admin/smriti', $entry)->assertOk()->json('id');
        $this->postJson('/admin/smriti', ['id' => $id] + $entry)->assertOk()->assertJsonPath('id', $id); // tried again: the same entry
        $this->postJson('/admin/smriti', ['section' => 'nope'] + $entry)->assertStatus(422);
        $this->postJson('/admin/smriti', ['section' => 'atal_kavita'])->assertStatus(422)->assertJsonValidationErrors('title');

        $this->postJson("/admin/smriti/$id/copy", ['source_id' => $src->id, 'from' => 4, 'to' => 6])->assertStatus(422);
        $this->postJson("/admin/smriti/$id/copy", ['source_id' => $src->id, 'from' => 3, 'to' => 2])->assertStatus(422);
        $this->postJson("/admin/smriti/$id/copy", ['source_id' => $src->id, 'from' => 2, 'to' => 4])->assertOk()->assertJson(['pages' => 3]);
        $this->postJson("/admin/import/$id/publish")->assertOk();

        $api = $this->getJson("/api/v1/issues/$id")->assertOk()->assertJsonCount(3, 'data.pages')
            ->assertJsonPath('data.title', 'Fiji')->assertJsonPath('data.title_hi', 'फ़ीजी')->assertJsonPath('data.country_hi', 'फ़ीजी')
            ->assertJsonPath('data.author', 'Subashni Lata Kumar')->assertJsonPath('data.author_hi', 'सुभाषिनी लता कुमार')
            ->assertJsonPath('data.volume', null)->assertJsonPath('data.is_special', true)->assertJsonPath('data.source_title', 'विदेश में हिंदी');
        $this->assertSame([1, 2, 3], array_column($api->json('data.pages'), 'n'));
        $this->assertSame(['image 2', 'image 3', 'image 4'], Issue::find($id)->pages->map(fn ($p) => Storage::disk('issues')->get($p->image_path))->all());
        $this->assertSame(5, $src->fresh()->pages()->count());

        // published entries are not overwritten; deleting one leaves the issue's files alone
        $this->postJson("/admin/smriti/$id/copy", ['source_id' => $src->id, 'from' => 1, 'to' => 1])->assertStatus(422);
        $this->get("/admin/issues/$id/edit")->assertOk()->assertSee('सुभाषिनी लता कुमार')->assertDontSee('Issue number');
        $this->put("/admin/issues/$id", ['section' => 'videshi_kalam', 'country' => 'AU', 'author' => 'Peter Friedlander', 'title' => '', 'title_hi' => '', 'year' => 2024])->assertSessionHasNoErrors();
        $this->assertSame(['Australia', 'ऑस्ट्रेलिया', 'videshi_kalam'], [Issue::find($id)->title, Issue::find($id)->title_hi, Issue::find($id)->section]);
        $this->get('/admin/issues?section=smriti&q=friedlander')->assertOk()->assertSee('Australia');
        $this->delete("/admin/issues/$id")->assertRedirect();
        Storage::disk('issues')->assertExists("{$src->id}/p3.webp");
        $this->post('/admin/issues', ['title' => ''])->assertSessionHasErrors('title'); // a normal issue still needs one
    }

    public function test_many_topics_at_once(): void
    {
        ContributionTopic::create(['title_hi' => 'पुराना विषय', 'title_en' => 'Old topic', 'is_open' => true]);
        $this->actingAs(User::factory()->create())->post('/admin/entries/topics/list', ['is_open' => 1,
            'list' => "(iv) भारतीय संस्कृति का वैश्विक प्रभाव | The Global Influence of Indian Culture\r\n\r\n(viii) भारतीय लोककलाएं: परंपरा और नवाचार\n5. पुराना विषय\n(iv) भारतीय संस्कृति का वैश्विक प्रभाव"])
            ->assertRedirect()->assertSessionHas('status', '2 topics added, 2 already in the list. No notification was sent.');
        $this->assertSame([['भारतीय संस्कृति का वैश्विक प्रभाव', 'The Global Influence of Indian Culture'], ['भारतीय लोककलाएं: परंपरा और नवाचार', 'भारतीय लोककलाएं: परंपरा और नवाचार']],
            ContributionTopic::latest('id')->limit(2)->get()->reverse()->map(fn ($t) => [$t->title_hi, $t->title_en])->values()->all());
        $this->assertCount(3, $this->getJson('/api/v1/contributions/config')->json('topics'));
    }

    public function test_periods_past_open_and_last_date(): void
    {
        $p = $this->openPeriod();
        $res = $this->getJson('/api/v1/contributions/config')->assertOk()->assertJson(['open' => true]);
        $states = collect($res->json('periods'))->pluck('state', 'key');
        $this->assertSame('past', $states['2027-01']);
        $this->assertSame('open', $states['2027-03']);
        $this->assertSame('closed', $states['2027-05']);
        $this->assertSame('2028-03', $states->keys()->last());
        $this->assertSame('मार्च–अप्रैल 2027', collect($res->json('periods'))->firstWhere('key', '2027-03')['label_hi']);

        $p->update(['last_date' => '2027-03-10']);
        $this->assertSame('open', $p->fresh()->state());
        Carbon::setTestNow('2027-03-10 19:00:00'); // 00:30 on the 11th in India
        $this->assertSame('closed', $p->fresh()->state());
        $p->update(['last_date' => null]);
        Carbon::setTestNow('2027-04-30 18:00:00'); // 23:30 in India
        $this->assertSame('open', $p->fresh()->state());
        Carbon::setTestNow('2027-04-30 19:00:00'); // 1 May in India
        $this->assertSame('past', $p->fresh()->state());
    }

    public function test_sending_an_entry(): void
    {
        Storage::fake('local');
        $this->openPeriod();
        [$u, $h] = $this->reader('Anna', ['city' => 'Berlin', 'country' => 'Germany', 'location_source' => 'ip']);
        $data = ['period' => '2027-03', 'kind' => 'poem', 'name' => 'Anna Schmidt', 'email' => 'Anna@example.com', 'country' => 'DE', 'phone' => '0151 12345678', 'body' => 'मेरी कविता', 'original' => '1'];

        $this->postJson('/api/v1/contributions', $data)->assertStatus(401);
        $reg = $this->as($h)->postJson('/api/v1/contributions', $data)->assertStatus(201)->json('entry.reg_no');
        $this->assertMatchesRegularExpression('/^GGN-202703-\d{5}$/', $reg);
        $e = Contribution::first();
        $this->assertSame(['4915112345678', 'Berlin', null, 'anna@example.com'], [$e->phone, $e->city, $e->topic_hi, $e->email]);
        // the name and number typed in the form are now the profile's
        $this->as($h)->getJson('/api/v1/me')->assertJsonPath('user.name', 'Anna Schmidt')->assertJsonPath('user.phone', '+4915112345678');

        // a file instead of text
        $this->as($h)->post('/api/v1/contributions', ['body' => '', 'file' => UploadedFile::fake()->create('lekh.pdf', 200, 'application/pdf')] + $data, ['Accept' => 'application/json'])->assertStatus(201)->assertJsonPath('entry.has_file', true);
        Storage::disk('local')->assertExists(Contribution::latest('id')->first()->file_path);

        // refused
        $this->as($h)->postJson('/api/v1/contributions', ['body' => ''] + $data)->assertStatus(422)->assertJsonValidationErrors('body');
        $this->as($h)->postJson('/api/v1/contributions', ['period' => '2027-01'] + $data)->assertStatus(422)->assertJson(['code' => 'closed']);
        $this->as($h)->postJson('/api/v1/contributions', ['period' => '2027-05'] + $data)->assertStatus(422);
        $this->as($h)->postJson('/api/v1/contributions', ['phone' => '12'] + $data)->assertStatus(422)->assertJsonValidationErrors('phone');
        $this->as($h)->postJson('/api/v1/contributions', ['original' => '0'] + $data)->assertStatus(422)->assertJsonValidationErrors('original');
        $this->as($h)->post('/api/v1/contributions', ['file' => UploadedFile::fake()->create('x.php', 2, 'text/x-php')] + $data, ['Accept' => 'application/json'])->assertStatus(422);

        $this->as($h)->getJson('/api/v1/me/contributions')->assertOk()->assertJsonCount(2, 'data')->assertJsonPath('data.0.section', 'period')
            ->assertJsonPath('data.1.body', 'मेरी कविता')->assertJsonPath('data.0.file_name', 'lekh.pdf')->assertJsonPath('data.1.name', 'Anna Schmidt');

        // the admin sees where it came from, and can download the file
        $admin = User::factory()->create();
        $withFile = Contribution::latest('id')->first();
        $this->actingAs($admin)->get('/admin/entries')->assertOk()->assertSee('Berlin, Germany')->assertSee('+4915112345678');
        $this->actingAs($admin)->get('/admin/entries?country=Germany&kind=poem&q=anna')->assertOk()->assertSee($reg);
        $this->actingAs($admin)->get('/admin/entries?status=accepted')->assertOk()->assertDontSee($reg);
        $this->actingAs($admin)->get("/admin/entries/{$e->id}")->assertOk()->assertSee('मेरी कविता');
        $this->actingAs($admin)->get("/admin/entries/{$withFile->id}/file")->assertOk()->assertDownload($withFile->reg_no.'.pdf');
        $this->actingAs($admin)->put("/admin/entries/{$e->id}", ['status' => 'accepted', 'admin_note' => 'good'])->assertRedirect();
        $this->assertStringContainsString('Berlin', $this->actingAs($admin)->get('/admin/entries/export')->assertOk()->streamedContent());
        $this->actingAs($admin)->get('/admin/readers?login=email&city=Berlin')->assertOk()->assertSee('E-mail OTP');

        // deleting the account keeps the entry but not the link to the account
        $this->as($h)->deleteJson('/api/v1/me')->assertOk();
        $this->assertNull($e->fresh()->app_user_id);

        $this->actingAs($admin)->delete("/admin/entries/{$withFile->id}")->assertRedirect();
        Storage::disk('local')->assertMissing($withFile->file_path);
    }

    public function test_admin_opens_period_and_everyone_is_notified_once(): void
    {
        config(['gagananchal.push_enabled' => true]);
        Http::fake(['*' => Http::response(['data' => [['status' => 'ok', 'id' => 'a'], ['status' => 'error', 'details' => ['error' => 'DeviceNotRegistered']]]])]);
        Device::create(['install_id' => str_repeat('a', 20), 'platform' => 'android', 'locale' => 'hi', 'push_token' => 'ExponentPushToken[1]']);
        Device::create(['install_id' => str_repeat('b', 20), 'platform' => 'ios', 'locale' => 'en', 'push_token' => 'ExponentPushToken[2]']);
        $admin = User::factory()->create();

        $this->actingAs($admin)->get('/admin/entries/periods')->assertOk()->assertSee('March–April 2027');
        $this->actingAs($admin)->get('/admin/entries/periods/2027-03')->assertOk();
        $this->actingAs($admin)->get('/admin/entries/periods/2027-04')->assertNotFound();
        $this->actingAs($admin)->put('/admin/entries/periods/2027-01', ['is_open' => 1])->assertSessionHasErrors('period');
        $this->actingAs($admin)->put('/admin/entries/periods/2027-03', ['is_open' => 1, 'last_date' => '2027-03-01'])->assertSessionHasErrors('last_date');
        $this->actingAs($admin)->put('/admin/entries/periods/2027-03', ['is_open' => 1, 'notify' => 1])->assertRedirect()->assertSessionHasNoErrors();

        Http::assertSentCount(1);
        Http::assertSent(fn ($r) => $r[0]['title'] === 'रचनाएँ आमंत्रित हैं' && $r[1]['title'] === 'Entries are open' && ((array) $r[0]['data'])['screen'] === 'submit' && $r[0]['channelId'] === 'default');
        $p = ContributionPeriod::first();
        $this->assertNotNull($p->notified_at);
        $this->assertSame(2, Device::count());                                  // the install stays counted
        $this->assertNull(Device::where('platform', 'ios')->first()->push_token); // but gets no more notifications
    }

    public function test_topic_of_an_issue_is_fixed_and_comes_from_the_admin(): void
    {
        $admin = User::factory()->create();
        $this->actingAs($admin)->put('/admin/entries/periods/2027-03', ['is_open' => 1, 'last_date' => '2027-03-31', 'topic_hi' => 'गिरमिटिया देशों में भारत', 'topic_en' => 'India in the Girmitiya Countries'])->assertSessionHasNoErrors();
        $this->actingAs($admin)->get('/admin/entries/periods')->assertOk()->assertSee('गिरमिटिया देशों में भारत')->assertSee('Any subject');
        $this->actingAs($admin)->get('/admin/entries/periods/2027-03')->assertOk()->assertSee('India in the Girmitiya Countries');

        $p = collect($this->getJson('/api/v1/contributions/config')->json('periods'))->firstWhere('key', '2027-03');
        $this->assertSame(["गिरमिटिया देशों में भारत\nअंतिम तिथि: 31 मार्च 2027", 'India in the Girmitiya Countries · Last date: 31 Mar 2027', 'मार्च–अप्रैल 2027', '2027-03-31', 'open'],
            [$p['topic_hi'], $p['topic_en'], $p['label_hi'], $p['last_date'], $p['state']]);

        [, $h] = $this->reader();
        $data = ['period' => '2027-03', 'kind' => 'poem', 'name' => 'Anna', 'email' => 'a@example.com', 'country' => 'IN', 'phone' => '9876543210', 'body' => 'कविता', 'original' => '1'];
        $this->as($h)->postJson('/api/v1/contributions', $data)->assertStatus(201)->assertJsonPath('entry.section', 'period')
            ->assertJsonPath('entry.topic_hi', 'गिरमिटिया देशों में भारत')->assertJsonPath('entry.period_en', 'March–April 2027');
        // one language fills both; empty means any subject
        $this->actingAs($admin)->put('/admin/entries/periods/2027-03', ['is_open' => 1, 'topic_en' => 'Home'])->assertSessionHasNoErrors();
        $this->assertSame('Home', ContributionPeriod::first()->topic_hi);
        $this->actingAs($admin)->put('/admin/entries/periods/2027-03', ['is_open' => 1])->assertSessionHasNoErrors();
        $this->assertNull(ContributionPeriod::first()->topic_hi);
        // without a topic the date stands beside the months, and only once
        ContributionPeriod::first()->update(['last_date' => '2027-03-31']);
        $p = collect($this->getJson('/api/v1/contributions/config')->json('periods'))->firstWhere('key', '2027-03');
        $this->assertSame(['मार्च–अप्रैल 2027 · अंतिम तिथि: 31 मार्च 2027', null, null], [$p['label_hi'], $p['topic_hi'], $p['last_date']]);
        $topic = ContributionTopic::create(['title_hi' => 'घर', 'title_en' => 'Home', 'is_open' => true, 'last_date' => '2027-12-05']);
        $this->assertSame(['घर (अंतिम तिथि: 5 दिसंबर 2027)', 'Home (Last date: 5 Dec 2027)'], [$topic->toApi()['hi'], $topic->toApi()['en']]);
        $this->assertSame('गिरमिटिया देशों में भारत', Contribution::first()->topic_hi);
    }

    /** ICCR's web server blocks PATCH and DELETE, so the app sends them as POST with "_method". */
    public function test_patch_and_delete_work_as_post(): void
    {
        [$u, $h] = $this->reader();
        $issue = $this->issue();
        $this->as($h)->postJson('/api/v1/me', ['_method' => 'PATCH', 'name' => 'Anna Maria'])->assertOk()->assertJsonPath('user.name', 'Anna Maria');
        $this->as($h)->postJson("/api/v1/issues/{$issue->id}/like")->assertOk()->assertJsonPath('liked', true);
        $this->as($h)->postJson("/api/v1/issues/{$issue->id}/like", ['_method' => 'DELETE'])->assertOk()->assertJsonPath('liked', false);
        $this->as($h)->postJson('/api/v1/me', ['_method' => 'DELETE'])->assertOk();
        $this->assertNull(AppUser::find($u->id));
    }

    public function test_general_section_and_its_switch(): void
    {
        [, $h] = $this->reader();
        $data = ['section' => 'general', 'kind' => 'poem', 'name' => 'Anna', 'email' => 'a@example.com', 'country' => 'IN', 'phone' => '9876543210', 'body' => 'कविता', 'original' => '1'];
        $this->as($h)->postJson('/api/v1/contributions', $data)->assertStatus(201)->assertJsonPath('entry.section', 'general')->assertJsonPath('entry.topic_hi', null);
        $e = Contribution::first();
        $this->assertMatchesRegularExpression('/^GGN-G-\d{5}$/', $e->reg_no);
        $this->as($h)->postJson('/api/v1/contributions', ['period' => '2027-03'] + $data)->assertStatus(422);
        $this->as($h)->postJson('/api/v1/contributions', ['section' => 'other'] + $data)->assertStatus(422);

        $admin = User::factory()->create();
        $this->actingAs($admin)->get('/admin/entries?for=general')->assertOk()->assertSee($e->reg_no)->assertSee('Literature / art / culture');
        $this->actingAs($admin)->get('/admin/entries?for=topics')->assertOk()->assertDontSee($e->reg_no);
        $this->actingAs($admin)->get("/admin/entries/{$e->id}")->assertOk();
        $this->actingAs($admin)->put('/admin/entries/sections', ['section' => 'general', 'on' => 0])->assertRedirect();
        $this->getJson('/api/v1/contributions/config')->assertJsonPath('sections.general', false)->assertJsonPath('sections.entries', true);
        $this->as($h)->postJson('/api/v1/contributions', $data)->assertStatus(422)->assertJson(['code' => 'closed']);
        $this->actingAs($admin)->put('/admin/entries/sections', ['section' => 'general', 'on' => 1]);
        $this->actingAs($admin)->put('/admin/entries/sections', ['section' => 'entries', 'on' => 0]);
        $this->getJson('/api/v1/contributions/config')->assertJsonPath('sections.general', false);
    }

    public function test_word_limit_is_for_typed_articles_only(): void
    {
        Storage::fake('local');
        [, $h] = $this->reader();
        $data = ['section' => 'general', 'kind' => 'article', 'name' => 'Anna', 'email' => 'a@example.com', 'country' => 'IN', 'phone' => '9876543210', 'original' => '1'];
        foreach ([2999 => 422, 3000 => 201, 5000 => 201, 5001 => 422] as $words => $status) {
            $res = $this->as($h)->postJson('/api/v1/contributions', $data + ['body' => rtrim(str_repeat("हिंदी\n", $words))])->assertStatus($status);
            $status === 422 && $res->assertJsonValidationErrors('body');
        }
        $this->as($h)->postJson('/api/v1/contributions', ['kind' => 'poem', 'body' => 'दो शब्द'] + $data)->assertStatus(201);
        $this->as($h)->post('/api/v1/contributions', $data + ['file' => UploadedFile::fake()->create('lekh.pdf', 200, 'application/pdf')], ['Accept' => 'application/json'])->assertStatus(201);
        $this->getJson('/api/v1/contributions/config')->assertJson(['min_words' => 3000, 'max_words' => 5000]);
    }

    public function test_topic_wise_entries_have_no_months(): void
    {
        config(['gagananchal.push_enabled' => true]);
        Http::fake(['*' => Http::response(['data' => [['status' => 'ok', 'id' => 'a']]])]);
        Device::create(['install_id' => str_repeat('a', 20), 'platform' => 'android', 'locale' => 'hi', 'push_token' => 'ExponentPushToken[1]']);
        $admin = User::factory()->create();
        $this->actingAs($admin)->get('/admin/entries/topics')->assertOk()->assertSee('No topics yet');
        $this->actingAs($admin)->get('/admin/entries/topics/new')->assertOk();
        $this->actingAs($admin)->post('/admin/entries/topics', ['title_hi' => '', 'title_en' => ''])->assertSessionHasErrors('title_hi');
        $this->actingAs($admin)->post('/admin/entries/topics', ['title_hi' => 'वसंत', 'is_open' => 1, 'notify' => 1])->assertSessionHasNoErrors();
        $this->actingAs($admin)->post('/admin/entries/topics', ['title_en' => 'Home', 'title_hi' => 'घर'])->assertSessionHasNoErrors();
        Http::assertSentCount(1);
        Http::assertSent(fn ($r) => str_contains($r[0]['body'], 'वसंत'));
        [$spring, $home] = ContributionTopic::orderBy('id')->get()->all();
        $this->assertNotNull($spring->notified_at);

        // only the open topic is offered, though no period is open
        $this->getJson('/api/v1/contributions/config')->assertJson(['open' => true, 'sections' => ['entries' => true, 'general' => true, 'scholar_form' => false]])
            ->assertJsonCount(1, 'topics')->assertJsonPath('topics.0.en', 'वसंत');

        [, $h] = $this->reader();
        $data = ['topic_id' => $spring->id, 'kind' => 'article', 'name' => 'Anna', 'email' => 'a@example.com', 'country' => 'IN', 'phone' => '9876543210', 'body' => str_repeat('लेख ', 3000), 'original' => '1'];
        $this->as($h)->postJson('/api/v1/contributions', $data)->assertStatus(201)
            ->assertJsonPath('entry.section', 'topic')->assertJsonPath('entry.topic_hi', 'वसंत');
        $this->assertMatchesRegularExpression('/^GGN-T\d{3}-\d{5}$/', Contribution::first()->reg_no);
        $this->as($h)->postJson('/api/v1/contributions', ['topic_id' => $home->id] + $data)->assertStatus(422)->assertJson(['code' => 'closed']);
        $this->as($h)->postJson('/api/v1/contributions', ['topic_id' => 999] + $data)->assertStatus(422);
        $this->as($h)->postJson('/api/v1/contributions', ['topic_id' => null] + $data)->assertStatus(422)->assertJsonValidationErrors('period');
        $spring->update(['last_date' => '2027-03-09']);
        $this->as($h)->postJson('/api/v1/contributions', $data)->assertStatus(422);

        $e = Contribution::first();
        $this->actingAs($admin)->get('/admin/entries?for=t'.$spring->id)->assertOk()->assertSee($e->reg_no)->assertSee('Topic-wise');
        $this->actingAs($admin)->get('/admin/entries?for=topics')->assertSee($e->reg_no);
        $this->actingAs($admin)->get('/admin/entries?for=p1')->assertOk()->assertDontSee($e->reg_no);
        $this->actingAs($admin)->get("/admin/entries/{$e->id}")->assertOk()->assertSee('वसंत');
        $this->assertStringContainsString('Topic-wise', $this->actingAs($admin)->get('/admin/entries/export')->streamedContent());
        $this->actingAs($admin)->get("/admin/entries/topics/{$spring->id}")->assertOk();
        $this->actingAs($admin)->put("/admin/entries/topics/{$spring->id}", ['title_hi' => 'नया'])->assertRedirect();
        $this->assertFalse($spring->fresh()->is_open);
        $this->actingAs($admin)->delete("/admin/entries/topics/{$spring->id}")->assertRedirect();
        $this->assertSame('वसंत', $e->fresh()->topic_hi);
        $this->actingAs($admin)->get("/admin/entries/{$e->id}")->assertOk()->assertSee('वसंत');
    }

    public function test_admin_switches_both_sections_of_the_submit_tab(): void
    {
        $this->openPeriod();
        ContributionTopic::create(['title_hi' => 'घर', 'title_en' => 'Home', 'is_open' => true]);
        $admin = User::factory()->create();
        $this->actingAs($admin)->get('/admin/entries')->assertOk()->assertSee('Information Form');
        $this->actingAs($admin)->put('/admin/entries/sections', ['section' => 'scholar_form', 'on' => 0])->assertRedirect();
        $this->getJson('/api/v1/contributions/config')->assertJson(['open' => true, 'sections' => ['entries' => true, 'scholar_form' => false]]);

        $this->actingAs($admin)->put('/admin/entries/sections', ['section' => 'entries', 'on' => 0])->assertRedirect();
        $res = $this->getJson('/api/v1/contributions/config')->assertJson(['open' => false, 'topics' => [], 'sections' => ['entries' => false]]);
        $this->assertNotContains('open', array_column($res->json('periods'), 'state'));
        [, $h] = $this->reader();
        $data = ['period' => '2027-03', 'kind' => 'poem', 'name' => 'Anna', 'email' => 'a@example.com', 'country' => 'IN', 'phone' => '9876543210', 'body' => 'x', 'original' => '1'];
        $this->as($h)->postJson('/api/v1/contributions', $data)->assertStatus(422)->assertJson(['code' => 'closed']);
        $this->actingAs($admin)->get('/admin/entries/topics')->assertSee('switched off');

        $this->actingAs($admin)->put('/admin/entries/sections', ['section' => 'entries', 'on' => 1])->assertRedirect();
        // app version 1.2.0 still sends a topic number with the period
        $this->as($h)->postJson('/api/v1/contributions', ['topic' => 1] + $data)->assertStatus(201);
        $this->actingAs($admin)->put('/admin/entries/sections', ['section' => 'nope', 'on' => 1])->assertSessionHasErrors('section');
    }

    public function test_push_test_reports_missing_firebase_key(): void
    {
        config(['gagananchal.push_enabled' => true]);
        Http::fake(['*' => Http::response(['data' => [['status' => 'error', 'message' => 'Unable to retrieve the FCM server key', 'details' => ['error' => 'InvalidCredentials']]]])]);
        $d = Device::create(['install_id' => str_repeat('a', 20), 'platform' => 'android', 'push_token' => 'ExponentPushToken[1]']);
        $admin = User::factory()->create();
        $this->actingAs($admin)->get('/admin/notifications')->assertOk()->assertSee('Send test');
        $this->actingAs($admin)->post("/admin/notifications/test/{$d->id}")->assertSessionHasErrors('push');
        $this->assertStringContainsString('Firebase', session('errors')->first('push'));
    }

    /** Apple does not allow insisting on a number that feedback does not need. */
    public function test_feedback_without_a_mobile_number(): void
    {
        $issue = $this->issue();
        [, $h] = $this->reader();
        $this->as($h)->postJson('/api/v1/feedback', ['issue_id' => $issue->id, 'message' => 'Good issue', 'name' => 'Anna', 'country' => 'IN', 'phone' => '', 'email' => 'a@example.com'])
            ->assertStatus(201)->assertJsonPath('feedback.phone', '');
        $this->actingAs(User::factory()->create())->get('/admin/feedback')->assertOk();
        $this->actingAs(User::factory()->create())->get('/admin/feedback/1')->assertOk()->assertSee('Not given');
    }

    public function test_feedback_on_the_last_three_issues(): void
    {
        $old = $this->issue(['title' => 'Old', 'sort_order' => 1]);
        $a = $this->issue(['title' => 'A', 'period' => 'March-June', 'year' => 2026, 'sort_order' => 2]);
        $b = $this->issue(['title' => 'B', 'title_hi' => 'विशेष अंक', 'sort_order' => 3]);
        $c = $this->issue(['title' => 'C', 'period' => 'November 2026-February 2027', 'year' => 2027, 'sort_order' => 4]);
        $draft = $this->issue(['title' => 'Draft', 'status' => 'draft', 'sort_order' => 9]);
        $smriti = $this->issue(['title' => 'Smriti', 'section' => 'atal_kavita', 'sort_order' => 8]);
        $list = $this->getJson('/api/v1/feedback/issues')->assertOk()->json('data');
        $this->assertSame([$c->id, $b->id, $a->id], array_column($list, 'id'));
        $this->assertSame(['नवंबर 2026–फ़रवरी 2027', 'विशेष अंक', 'मार्च–जून 2026'], array_column($list, 'title_hi'));
        $this->assertSame(['November 2026–February 2027', 'B', 'March–June 2026'], array_column($list, 'title_en'));

        [$u, $h] = $this->reader('Anna', ['city' => 'Berlin', 'country' => 'Germany', 'location_source' => 'ip']);
        $data = ['issue_id' => $a->id, 'message' => "बहुत अच्छा अंक।\nसुझाव: और कविताएँ।", 'name' => 'Anna  Schmidt', 'country' => 'DE', 'phone' => '0151 12345678', 'email' => 'someone-else@example.com'];
        $this->postJson('/api/v1/feedback', $data)->assertStatus(401);
        $this->as($h)->postJson('/api/v1/feedback', $data)->assertStatus(201)
            ->assertJsonPath('feedback.issue_hi', 'मार्च–जून 2026')->assertJsonPath('feedback.name', 'Anna Schmidt')
            ->assertJsonPath('feedback.email', 'anna@example.com');  // the confirmed login address, not the typed one
        $f = Feedback::first();
        $this->assertMatchesRegularExpression('/^GGN-F-\d{5}$/', $f->ref_no);
        $this->as($h)->getJson('/api/v1/me')->assertJsonPath('user.name', 'Anna Schmidt')->assertJsonPath('user.phone', '+4915112345678');

        foreach ([$old, $draft, $smriti] as $no) {
            $this->as($h)->postJson('/api/v1/feedback', ['issue_id' => $no->id] + $data)->assertStatus(422)->assertJson(['code' => 'closed']);
        }
        $this->as($h)->postJson('/api/v1/feedback', ['message' => ' '] + $data)->assertStatus(422)->assertJsonValidationErrors('message');
        $this->as($h)->postJson('/api/v1/feedback', ['phone' => '12'] + $data)->assertStatus(422)->assertJsonValidationErrors('phone');
        $this->as($h)->postJson('/api/v1/feedback', ['name' => '<b>'] + $data)->assertStatus(422)->assertJsonValidationErrors('name');
        $this->as($h)->getJson('/api/v1/me/feedback')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.message', $data['message']);
        [, $other] = $this->reader('Ben');
        $this->as($other)->getJson('/api/v1/me/feedback')->assertOk()->assertJsonCount(0, 'data');

        // an old account without an e-mail address has to give one
        $p = AppUser::create(['phone' => '919876543210', 'login_method' => 'phone']);
        $ph = ['Authorization' => 'Bearer '.$p->createToken('t')->plainTextToken];
        $this->as($ph)->postJson('/api/v1/feedback', ['email' => ''] + $data)->assertStatus(422)->assertJsonValidationErrors('email');
        $this->as($ph)->postJson('/api/v1/feedback', $data)->assertStatus(201)->assertJsonPath('feedback.email', 'someone-else@example.com');

        // admin: list, filter, open (marks it as read), export, delete
        $admin = User::factory()->create();
        $this->actingAs($admin)->get('/admin/feedback')->assertOk()->assertSee($f->ref_no)->assertSee('2 not read yet');
        $this->actingAs($admin)->get('/admin/feedback?q=anna&unread=1&issue='.rawurlencode('March–June 2026'))->assertOk()->assertSee($f->ref_no);
        $this->actingAs($admin)->get('/admin/feedback?q=nobody')->assertOk()->assertDontSee($f->ref_no);
        $this->actingAs($admin)->get("/admin/feedback/{$f->id}")->assertOk()->assertSee('और कविताएँ')->assertSee('Berlin, Germany');
        $this->assertNotNull($f->fresh()->read_at);
        $this->assertStringContainsString('Anna Schmidt', $this->actingAs($admin)->get('/admin/feedback/export')->assertOk()->streamedContent());

        // deleting the issue keeps the feedback with the issue's name; deleting the account removes it
        $a->delete();
        $this->assertSame([null, 'मार्च–जून 2026'], [$f->fresh()->issue_id, $f->fresh()->issue_hi]);
        $this->as($h)->deleteJson('/api/v1/me')->assertOk();
        $this->assertNull($f->fresh());
        $last = Feedback::first();
        $this->actingAs($admin)->delete("/admin/feedback/{$last->id}")->assertRedirect();
        $this->assertSame(0, Feedback::count());
    }

    public function test_new_admin_pages_need_login(): void
    {
        foreach (['/admin/entries', '/admin/entries/periods', '/admin/entries/topics', '/admin/entries/topics/new', '/admin/entries/export', '/admin/comments', '/admin/notifications', '/admin/feedback', '/admin/feedback/export'] as $u) {
            $this->get($u)->assertRedirect();
        }
    }
}
