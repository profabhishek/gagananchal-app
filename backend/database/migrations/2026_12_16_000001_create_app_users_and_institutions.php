<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // People who log in on Android (Google or mobile OTP). Separate from the admin "users" table.
        Schema::create('app_users', function (Blueprint $table) {
            $table->id();
            $table->string('name')->nullable();
            $table->string('email')->nullable()->unique();
            $table->string('phone', 15)->nullable()->unique();   // 91XXXXXXXXXX
            $table->string('google_id', 64)->nullable()->unique();
            $table->string('avatar_url', 500)->nullable();
            $table->string('login_method', 10);                   // google | phone
            $table->string('platform', 10)->nullable();           // android | ios
            $table->string('app_version', 20)->nullable();
            // Where the user is: GPS from the phone (Android) or estimated from the connection.
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->unsignedInteger('location_accuracy_m')->nullable();
            $table->string('city', 100)->nullable();
            $table->string('state', 100)->nullable();
            $table->string('country', 100)->nullable();
            $table->string('country_code', 2)->nullable();
            $table->string('location_source', 5)->nullable();     // gps | ip
            $table->timestamp('location_updated_at')->nullable();
            $table->string('ip', 45)->nullable();
            $table->timestamp('last_seen_at')->nullable();
            $table->timestamps();

            $table->index(['country', 'state']);
            $table->index('login_method');
        });

        // One-time passwords for mobile login. Only a hash of the code is stored.
        Schema::create('otp_codes', function (Blueprint $table) {
            $table->id();
            $table->string('phone', 15);
            $table->string('code_hash');
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->timestamp('expires_at');
            $table->timestamp('used_at')->nullable();
            $table->string('ip', 45)->nullable();
            $table->timestamps();

            $table->index(['phone', 'created_at']);
        });

        // Hindi-related institutions shown in the app's Institutions tab.
        Schema::create('institutions', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('name_hi')->nullable();
            $table->string('category', 100)->nullable();
            $table->string('city', 100)->nullable();
            $table->string('state', 100)->nullable();
            $table->string('country', 100)->nullable();
            $table->text('address')->nullable();
            $table->string('website', 500)->nullable();
            $table->string('email')->nullable();
            $table->string('phone', 50)->nullable();
            $table->text('description')->nullable();
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();

            $table->index(['is_active', 'sort_order']);
        });

        // Every app install (Android and iPhone), with or without login. Lets the admin see where
        // readers are, including iPhone users who never log in. Push tokens are optional now.
        Schema::table('devices', function (Blueprint $table) {
            $table->string('push_token', 200)->nullable()->change();
            $table->string('install_id', 64)->nullable()->unique()->after('id');
            $table->foreignId('app_user_id')->nullable()->after('install_id')->constrained('app_users')->nullOnDelete();
            $table->string('app_version', 20)->nullable()->after('locale');
            $table->string('ip', 45)->nullable()->after('app_version');
            $table->string('city', 100)->nullable()->after('ip');
            $table->string('state', 100)->nullable()->after('city');
            $table->string('country', 100)->nullable()->after('state');
            $table->string('country_code', 2)->nullable()->after('country');
            $table->timestamp('first_seen_at')->nullable()->after('country_code');
        });
    }

    public function down(): void
    {
        Schema::table('devices', function (Blueprint $table) {
            $table->dropConstrainedForeignId('app_user_id');
            $table->dropUnique(['install_id']);
            $table->dropColumn(['install_id', 'app_version', 'ip', 'city', 'state', 'country', 'country_code', 'first_seen_at']);
        });
        Schema::dropIfExists('institutions');
        Schema::dropIfExists('otp_codes');
        Schema::dropIfExists('app_users');
    }
};
