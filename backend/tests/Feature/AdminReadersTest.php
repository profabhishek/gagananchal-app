<?php

namespace Tests\Feature;

use App\Models\AppUser;
use App\Models\Device;
use App\Models\Institution;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class AdminReadersTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        return User::factory()->create();
    }

    private function seedReaders(): AppUser
    {
        $u = AppUser::create(['name' => 'राम कुमार', 'phone' => '919876543210', 'login_method' => 'phone', 'platform' => 'android',
            'latitude' => 28.65, 'longitude' => 77.04, 'location_accuracy_m' => 15, 'city' => 'Nangloi', 'state' => 'Delhi', 'country' => 'India',
            'location_source' => 'gps', 'last_seen_at' => now()]);
        AppUser::create(['name' => '=HYPERLINK("x")', 'email' => 'a@b.com', 'google_id' => 'g1', 'login_method' => 'google', 'state' => 'Bihar', 'country' => 'India', 'location_source' => 'ip']);
        Device::create(['install_id' => str_repeat('a', 20), 'platform' => 'ios', 'city' => 'Pune', 'state' => 'Maharashtra', 'country' => 'India']);
        Device::create(['install_id' => str_repeat('b', 20), 'platform' => 'android', 'app_user_id' => $u->id, 'push_token' => 'ExponentPushToken[x]']);

        return $u;
    }

    public function test_pages_need_login(): void
    {
        foreach (['/admin/readers', '/admin/readers/installs', '/admin/readers/export', '/admin/institutions'] as $url) {
            $this->get($url)->assertRedirect();
        }
    }

    public function test_readers_page_lists_location_and_filters(): void
    {
        $this->seedReaders();
        $admin = $this->admin();
        $this->actingAs($admin)->get('/admin/readers')->assertOk()
            ->assertSee('राम कुमार')->assertSee('+91 98765 43210')->assertSee('Nangloi, Delhi, India')
            ->assertSee('https://www.google.com/maps?q=28.65,77.04', false)->assertSee('Bihar');
        $this->actingAs($admin)->get('/admin/readers?login=google')->assertOk()->assertDontSee('राम कुमार')->assertSee('a@b.com');
        $this->actingAs($admin)->get('/admin/readers?q=98765')->assertOk()->assertSee('राम कुमार')->assertDontSee('a@b.com');
        $this->actingAs($admin)->get('/admin/readers?state=Delhi&source=gps')->assertOk()->assertSee('राम कुमार')->assertDontSee('a@b.com');
        $this->actingAs($admin)->get('/admin/readers/installs')->assertOk()->assertSee('Pune')->assertSee('iPhone');
        $this->actingAs($admin)->get('/admin/readers/installs?platform=android')->assertOk()->assertDontSee('Pune');
    }

    public function test_csv_export_is_excel_safe(): void
    {
        $this->seedReaders();
        $res = $this->actingAs($this->admin())->get('/admin/readers/export');
        $res->assertOk();
        $csv = $res->streamedContent();
        $this->assertStringStartsWith("\xEF\xBB\xBF", $csv);
        $this->assertStringContainsString('राम कुमार', $csv);
        $this->assertStringContainsString("\"'=HYPERLINK(\"\"x\"\")\"", $csv);
        $this->assertStringContainsString('GPS', $csv);
    }

    public function test_admin_can_delete_reader(): void
    {
        $u = $this->seedReaders();
        $u->createToken('app');
        $this->actingAs($this->admin())->delete('/admin/readers/'.$u->id)->assertRedirect(route('admin.readers.index'));
        $this->assertNull(AppUser::find($u->id));
        $this->assertDatabaseCount('personal_access_tokens', 0);
        $this->assertNull(Device::where('install_id', str_repeat('b', 20))->first()->app_user_id);
    }

    public function test_institution_crud(): void
    {
        $admin = $this->admin();
        $this->actingAs($admin)->get('/admin/institutions/create')->assertOk();
        $this->actingAs($admin)->post('/admin/institutions', ['name' => 'Kendriya Hindi Sansthan', 'name_hi' => 'केंद्रीय हिंदी संस्थान', 'city' => 'Agra',
            'website' => 'https://khsindia.org', 'is_active' => '1', 'sort_order' => '5'])->assertRedirect(route('admin.institutions.index'));
        $it = Institution::first();
        $this->assertTrue($it->is_active);
        $this->actingAs($admin)->get('/admin/institutions')->assertOk()->assertSee('केंद्रीय हिंदी संस्थान');
        $this->actingAs($admin)->put('/admin/institutions/'.$it->id, ['name' => 'KHS', 'sort_order' => '1'])->assertRedirect();
        $this->assertFalse($it->fresh()->is_active);       // unticked checkbox hides it
        $this->getJson('/api/v1/institutions')->assertJsonCount(0, 'data');
        $this->actingAs($admin)->post('/admin/institutions', ['name' => 'X', 'website' => 'javascript:alert(1)'])->assertSessionHasErrors('website');
        $this->actingAs($admin)->delete('/admin/institutions/'.$it->id)->assertRedirect();
        $this->assertSame(0, Institution::count());
    }

    public function test_institution_csv_import(): void
    {
        $admin = $this->admin();
        $csv = "\xEF\xBB\xBFName,name_hi,City,Country,website,sort_order\nKendriya Hindi Sansthan,केंद्रीय हिंदी संस्थान,Agra,India,https://khsindia.org,\nWardha University,,Wardha,India,,3\n\n";
        $file = UploadedFile::fake()->createWithContent('list.csv', $csv);
        $this->actingAs($admin)->post('/admin/institutions/import', ['file' => $file])->assertRedirect(route('admin.institutions.index'));
        $this->assertSame(2, Institution::count());
        $this->assertSame('केंद्रीय हिंदी संस्थान', Institution::where('city', 'Agra')->first()->name_hi);
        $this->assertSame(3, Institution::where('city', 'Wardha')->first()->sort_order);

        $bad = UploadedFile::fake()->createWithContent('bad.csv', "name,email\nGood,\n,missing@name.org\n");
        $this->actingAs($admin)->post('/admin/institutions/import', ['file' => $bad])->assertSessionHasErrors();
        $this->assertSame(2, Institution::count());          // nothing imported from a file with a bad row
    }

    public function test_account_deletion_page_is_public(): void
    {
        config(['gagananchal.support_email' => 'help@iccr.gov.in']);
        $this->get('/account-deletion')->assertOk()->assertSee('Delete my account')->assertSee('help@iccr.gov.in');
    }
}
