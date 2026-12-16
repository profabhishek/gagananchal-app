<?php

namespace Tests\Feature;

use App\Models\AppUser;
use App\Models\Device;
use App\Models\Institution;
use App\Models\Issue;
use App\Models\OtpCode;
use App\Services\PushNotifier;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;
use Tests\TestCase;

class AppUserApiTest extends TestCase
{
    use RefreshDatabase;

    private const INSTALL = 'a1b2c3d4-e5f6-4711-8888-123456789abc';

    protected function setUp(): void
    {
        parent::setUp();
        config(['gagananchal.sms.driver' => 'log', 'gagananchal.google_client_ids' => ['web-client.apps.googleusercontent.com']]);
        RateLimiter::clear('otp-send:min:919876543210');
    }

    /** Sends an OTP with the log driver and returns the code from the log line. */
    private function sendOtp(string $phone = '98765 43210'): string
    {
        $code = null;
        Log::listen(function ($msg) use (&$code) {
            if (preg_match('/: (\d{6}) is your OTP/', $msg->message, $m)) {
                $code = $m[1];
            }
        });
        $this->postJson('/api/v1/auth/otp/send', ['phone' => $phone])->assertOk()->assertJson(['ok' => true, 'phone' => '+91 98765 43210']);
        $this->assertNotNull($code);

        return $code;
    }

    public function test_install_registers_anonymous_iphone_and_android(): void
    {
        $this->postJson('/api/v1/installs', ['install_id' => self::INSTALL, 'platform' => 'ios', 'locale' => 'hi', 'app_version' => '1.1.0'])
            ->assertOk()->assertJson(['ok' => true, 'push' => false]);
        $this->postJson('/api/v1/installs', ['install_id' => self::INSTALL, 'platform' => 'ios', 'push_token' => 'ExponentPushToken[abc_DEF-123]'])
            ->assertOk()->assertJson(['push' => true]);
        $this->assertSame(1, Device::count());
        $d = Device::first();
        $this->assertSame('ExponentPushToken[abc_DEF-123]', $d->push_token);
        $this->assertSame('hi', $d->locale);              // kept from the first call
        $this->assertNotNull($d->first_seen_at);

        // notifications switched off: empty token clears it
        $this->postJson('/api/v1/installs', ['install_id' => self::INSTALL, 'platform' => 'ios', 'push_token' => ''])->assertOk()->assertJson(['push' => false]);
        $this->assertNull(Device::first()->push_token);

        $this->postJson('/api/v1/installs', ['install_id' => 'bad id!', 'platform' => 'ios'])->assertStatus(422);
        $this->postJson('/api/v1/installs', ['install_id' => self::INSTALL, 'platform' => 'windows'])->assertStatus(422);
        $this->postJson('/api/v1/installs', ['install_id' => self::INSTALL, 'platform' => 'ios', 'push_token' => 'nope'])->assertStatus(422);
    }

    public function test_old_device_row_with_same_token_is_merged(): void
    {
        $this->postJson('/api/v1/devices', ['push_token' => 'ExponentPushToken[old]', 'platform' => 'android'])->assertOk();
        $this->postJson('/api/v1/installs', ['install_id' => self::INSTALL, 'platform' => 'android', 'push_token' => 'ExponentPushToken[old]'])->assertOk();
        $this->assertSame(1, Device::count());
        $this->assertSame(self::INSTALL, Device::first()->install_id);
    }

    public function test_phone_otp_login_full_flow(): void
    {
        $this->postJson('/api/v1/installs', ['install_id' => self::INSTALL, 'platform' => 'android'])->assertOk();
        $code = $this->sendOtp();
        $this->assertSame(1, OtpCode::count());
        $this->assertNotSame($code, OtpCode::first()->code_hash);   // stored hashed

        // resend within a minute is refused
        $this->postJson('/api/v1/auth/otp/send', ['phone' => '9876543210'])->assertStatus(429)->assertJsonStructure(['retry_after']);

        $wrong = $code === '000000' ? '111111' : '000000';
        $this->postJson('/api/v1/auth/otp/verify', ['phone' => '9876543210', 'otp' => $wrong])->assertStatus(422);
        $res = $this->postJson('/api/v1/auth/otp/verify', ['phone' => '+919876543210', 'otp' => $code, 'install_id' => self::INSTALL, 'platform' => 'android', 'app_version' => '1.1.0'])
            ->assertOk()->assertJsonPath('user.phone', '+91 98765 43210')->assertJsonPath('user.login_method', 'phone');
        $token = $res->json('token');
        $this->assertNotEmpty($token);
        // the code works once
        $this->postJson('/api/v1/auth/otp/verify', ['phone' => '9876543210', 'otp' => $code])->assertStatus(422);

        $user = AppUser::first();
        $this->assertSame('919876543210', $user->phone);
        $this->assertSame($user->id, Device::first()->app_user_id);

        $auth = ['Authorization' => 'Bearer '.$token];
        $this->getJson('/api/v1/me', $auth)->assertOk()->assertJsonPath('user.id', $user->id);
        $this->patchJson('/api/v1/me', ['name' => 'राम  कुमार'], $auth)->assertOk()->assertJsonPath('user.name', 'राम कुमार');
        $this->patchJson('/api/v1/me', ['name' => '<script>'], $auth)->assertStatus(422);

        $this->postJson('/api/v1/me/location', ['latitude' => 28.6519, 'longitude' => 77.0453, 'accuracy' => 12.4, 'city' => 'Nangloi', 'state' => 'Delhi', 'country' => 'India', 'country_code' => 'in'], $auth)->assertOk();
        $user->refresh();
        $this->assertSame('gps', $user->location_source);
        $this->assertSame('Delhi', $user->state);
        $this->assertSame('IN', $user->country_code);
        $this->assertSame(12, $user->location_accuracy_m);
        $this->assertStringContainsString('28.6519', $user->mapUrl());
        $this->postJson('/api/v1/me/location', ['latitude' => 120, 'longitude' => 0], $auth)->assertStatus(422);

        // logging in again with the same number gives the same account
        RateLimiter::clear('otp-send:min:919876543210');
        $code2 = $this->sendOtp('09876543210');
        $this->postJson('/api/v1/auth/otp/verify', ['phone' => '9876543210', 'otp' => $code2])->assertOk()->assertJsonPath('user.id', $user->id);
        $this->assertSame(1, AppUser::count());

        // logout ends only this token
        $this->postJson('/api/v1/auth/logout', ['install_id' => self::INSTALL], $auth)->assertOk();
        $this->assertSame(1, $user->tokens()->count());
        $this->assertNull(Device::first()->app_user_id);
    }

    public function test_api_needs_a_token(): void
    {
        $this->getJson('/api/v1/me')->assertStatus(401);
        $this->deleteJson('/api/v1/me')->assertStatus(401);
        $this->getJson('/api/v1/me', ['Authorization' => 'Bearer 1|nonsense'])->assertStatus(401);
    }

    public function test_invalid_phone_and_otp_formats(): void
    {
        $this->postJson('/api/v1/auth/otp/send', ['phone' => '12345'])->assertStatus(422);
        $this->postJson('/api/v1/auth/otp/send', ['phone' => '5876543210'])->assertStatus(422);
        $this->postJson('/api/v1/auth/otp/verify', ['phone' => '9876543210', 'otp' => '12'])->assertStatus(422);
        $this->assertSame(0, AppUser::count());
    }

    public function test_otp_locks_after_max_attempts(): void
    {
        $code = $this->sendOtp();
        $wrong = $code === '000000' ? '111111' : '000000';
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/v1/auth/otp/verify', ['phone' => '9876543210', 'otp' => $wrong]);
        }
        RateLimiter::clear('127.0.0.1');
        $this->postJson('/api/v1/auth/otp/verify', ['phone' => '9876543210', 'otp' => $code])->assertStatus(422);
    }

    public function test_reviewer_test_number_uses_fixed_code_without_sms(): void
    {
        config(['gagananchal.otp.test_phone' => '9999999999', 'gagananchal.otp.test_code' => '246810', 'gagananchal.sms.driver' => 'nic']);
        $this->postJson('/api/v1/auth/otp/send', ['phone' => '9999999999'])->assertOk();
        $this->postJson('/api/v1/auth/otp/verify', ['phone' => '9999999999', 'otp' => '246810'])->assertOk();
        $this->postJson('/api/v1/auth/otp/verify', ['phone' => '9999999999', 'otp' => '111111'])->assertStatus(422);
    }

    public function test_sms_failure_is_reported_and_not_counted(): void
    {
        config(['gagananchal.sms.driver' => 'nic']); // not configured -> throws
        $this->postJson('/api/v1/auth/otp/send', ['phone' => '9876543210'])->assertStatus(503);
        $this->assertSame(0, OtpCode::count());
    }

    public function test_nic_gateway_request_has_dlt_fields(): void
    {
        config(['gagananchal.sms.driver' => 'nic', 'gagananchal.sms.nic' => [
            'endpoint' => 'https://smsgw.sms.gov.in/failsafe/HttpLink', 'username' => 'u', 'pin' => 'p', 'sender_id' => 'ICCRIN',
            'dlt_entity_id' => '1001', 'dlt_template_id' => '2002', 'timeout' => 5,
        ]]);
        Http::fake(['smsgw.sms.gov.in/*' => Http::response('Message Accepted for Request ID=123', 200)]);
        $this->postJson('/api/v1/auth/otp/send', ['phone' => '9876543210'])->assertOk();
        Http::assertSent(function ($req) {
            parse_str(parse_url($req->url(), PHP_URL_QUERY), $q);

            return $q['mnumber'] === '919876543210' && $q['signature'] === 'ICCRIN' && $q['dlt_entity_id'] === '1001'
                && $q['dlt_template_id'] === '2002' && preg_match('/^\d{6} is your OTP/', $q['message']);
        });
    }

    public function test_google_login_creates_and_reuses_account(): void
    {
        Http::fake(['oauth2.googleapis.com/*' => Http::response([
            'iss' => 'https://accounts.google.com', 'aud' => 'web-client.apps.googleusercontent.com', 'sub' => '1234567890',
            'email' => 'Reader@Gmail.com', 'email_verified' => 'true', 'name' => 'Reader One', 'picture' => 'https://lh3.googleusercontent.com/a/x', 'exp' => (string) (time() + 600),
        ])]);
        $this->postJson('/api/v1/auth/google', ['id_token' => 'tok', 'platform' => 'android'])->assertOk()
            ->assertJsonPath('user.email', 'reader@gmail.com')->assertJsonPath('user.name', 'Reader One')->assertJsonPath('user.login_method', 'google');
        $this->postJson('/api/v1/auth/google', ['id_token' => 'tok'])->assertOk();
        $this->assertSame(1, AppUser::count());
    }

    public function test_google_token_for_another_app_is_refused(): void
    {
        Http::fake(['oauth2.googleapis.com/*' => Http::response([
            'iss' => 'accounts.google.com', 'aud' => 'someone-else.apps.googleusercontent.com', 'sub' => '1', 'exp' => (string) (time() + 600),
        ])]);
        $this->postJson('/api/v1/auth/google', ['id_token' => 'tok'])->assertStatus(401);
        Http::fake(['oauth2.googleapis.com/*' => Http::response(['error' => 'invalid_token'], 400)]);
        $this->postJson('/api/v1/auth/google', ['id_token' => 'tok'])->assertStatus(401);
        $this->assertSame(0, AppUser::count());
    }

    public function test_delete_account_removes_personal_data(): void
    {
        $this->postJson('/api/v1/installs', ['install_id' => self::INSTALL, 'platform' => 'android'])->assertOk();
        $code = $this->sendOtp();
        $token = $this->postJson('/api/v1/auth/otp/verify', ['phone' => '9876543210', 'otp' => $code, 'install_id' => self::INSTALL])->json('token');
        $this->deleteJson('/api/v1/me', [], ['Authorization' => 'Bearer '.$token])->assertOk();
        $this->assertSame(0, AppUser::count());
        $this->assertSame(0, OtpCode::count());
        $this->assertDatabaseCount('personal_access_tokens', 0);
        $this->assertSame(1, Device::count());                // anonymous install stays
        $this->assertNull(Device::first()->app_user_id);
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/v1/me', ['Authorization' => 'Bearer '.$token])->assertStatus(401);
    }

    public function test_institutions_list_only_active_in_order(): void
    {
        Institution::create(['name' => 'B Sansthan', 'sort_order' => 2]);
        Institution::create(['name' => 'A Sansthan', 'sort_order' => 1, 'name_hi' => 'अ संस्थान', 'website' => 'https://example.org']);
        Institution::create(['name' => 'Hidden', 'is_active' => false]);
        $this->getJson('/api/v1/institutions')->assertOk()->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.name_hi', 'अ संस्थान')->assertJsonPath('data.1.name', 'B Sansthan');
    }

    public function test_push_skips_installs_without_token(): void
    {
        config(['gagananchal.push_enabled' => true]);
        Device::create(['install_id' => self::INSTALL, 'platform' => 'ios']);
        Device::create(['install_id' => self::INSTALL.'x', 'platform' => 'android', 'push_token' => 'ExponentPushToken[ok]']);
        Http::fake(['exp.host/*' => Http::response(['data' => [['status' => 'ok']]])]);
        $issue = Issue::create(['title' => 'T', 'status' => 'published']);
        $r = app(PushNotifier::class)->newIssue($issue);
        $this->assertSame(1, $r['sent']);
        Http::assertSent(fn ($req) => count($req->data()) === 1 && $req->data()[0]['to'] === 'ExponentPushToken[ok]');
    }

    public function test_install_city_from_connection_behind_load_balancer(): void
    {
        // MaxMind's public test database (tests/fixtures); 81.2.69.142 is London in it
        config(['gagananchal.geoip_db' => base_path('tests/fixtures/GeoIP2-City-Test.mmdb')]);
        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.5', 'HTTP_X_FORWARDED_FOR' => '8.8.8.8, 81.2.69.142'])
            ->postJson('/api/v1/installs', ['install_id' => self::INSTALL, 'platform' => 'ios'])->assertOk();
        $d = Device::first();
        $this->assertSame('81.2.69.142', $d->ip);
        $this->assertSame(['London', 'England', 'United Kingdom', 'GB'], [$d->city, $d->state, $d->country, $d->country_code]);
    }

    public function test_gps_without_place_name_takes_city_from_connection(): void
    {
        config(['gagananchal.geoip_db' => base_path('tests/fixtures/GeoIP2-City-Test.mmdb')]);
        $u = AppUser::create(['phone' => '919876543210', 'login_method' => 'phone']);
        $token = $u->createToken('app')->plainTextToken;
        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.5', 'HTTP_X_FORWARDED_FOR' => '81.2.69.142'])
            ->postJson('/api/v1/me/location', ['latitude' => 51.5, 'longitude' => -0.12], ['Authorization' => 'Bearer '.$token])->assertOk();
        $u->refresh();
        $this->assertSame(['gps', 'London', 'England', 'GB'], [$u->location_source, $u->city, $u->state, $u->country_code]);
        $this->assertSame(51.5, $u->latitude);
    }
}
