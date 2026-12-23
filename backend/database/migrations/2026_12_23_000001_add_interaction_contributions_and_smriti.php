<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // "Smriti Ke Sandarbh Se" entries are PDFs like the issues, so they use the same table and reader.
        Schema::table('issues', function (Blueprint $table) {
            $table->string('section', 30)->nullable()->after('id');   // null = a Gagananchal issue
            $table->string('author', 150)->nullable()->after('title_hi');
            $table->index(['section', 'status', 'sort_order']);
        });

        Schema::table('app_users', function (Blueprint $table) {
            // number typed by a reader who logged in by e-mail OTP (not verified by SMS), E.164 without "+"
            $table->string('contact_phone', 15)->nullable()->after('phone');
            $table->timestamp('comments_blocked_at')->nullable()->after('last_seen_at');
        });

        // One-time codes now go to a mobile number or an e-mail address. Codes live only minutes, so nothing is lost.
        Schema::dropIfExists('otp_codes');
        Schema::create('otp_codes', function (Blueprint $table) {
            $table->id();
            $table->string('identifier', 191);            // 919876543210 or name@example.com
            $table->string('code_hash');
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('used_at')->nullable();
            $table->string('ip', 45)->nullable();
            $table->timestamps();
            $table->index(['identifier', 'created_at']);
        });

        Schema::create('issue_likes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('issue_id')->constrained()->cascadeOnDelete();
            $table->foreignId('app_user_id')->constrained('app_users')->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['issue_id', 'app_user_id']);
        });

        Schema::create('issue_comments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('issue_id')->constrained()->cascadeOnDelete();
            $table->foreignId('app_user_id')->constrained('app_users')->cascadeOnDelete();
            $table->text('body');
            $table->string('status', 10)->default('visible');       // visible | hidden
            $table->string('hidden_reason', 20)->nullable();         // admin | reports
            $table->boolean('is_reviewed')->default(false);          // admin looked at it and kept it
            $table->string('ip', 45)->nullable();
            $table->timestamps();
            $table->index(['issue_id', 'status', 'id']);
        });

        Schema::create('comment_reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('issue_comment_id')->constrained()->cascadeOnDelete();
            $table->foreignId('app_user_id')->constrained('app_users')->cascadeOnDelete();
            $table->string('reason', 20);
            $table->timestamps();
            $table->unique(['issue_comment_id', 'app_user_id']);
        });

        Schema::create('user_blocks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('app_user_id')->constrained('app_users')->cascadeOnDelete();
            $table->foreignId('blocked_user_id')->constrained('app_users')->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['app_user_id', 'blocked_user_id']);
        });

        // Bi-monthly invitation periods: Jan-Feb, Mar-Apr … A row exists once the admin has set one up.
        Schema::create('contribution_periods', function (Blueprint $table) {
            $table->id();
            $table->unsignedSmallInteger('year');
            $table->unsignedTinyInteger('start_month');               // 1, 3, 5, 7, 9, 11
            $table->boolean('is_open')->default(false);
            $table->json('topics')->nullable();                       // [{"no":1,"hi":"…","en":"…"}]
            $table->date('last_date')->nullable();                    // optional closing date (included)
            $table->timestamp('notified_at')->nullable();
            $table->timestamps();
            $table->unique(['year', 'start_month']);
        });

        Schema::create('contributions', function (Blueprint $table) {
            $table->id();
            $table->string('reg_no', 30)->nullable()->unique();
            $table->foreignId('contribution_period_id')->constrained();
            $table->foreignId('app_user_id')->nullable()->constrained('app_users')->nullOnDelete();
            $table->unsignedTinyInteger('topic_no');
            $table->string('topic_hi')->nullable();                   // copy, so later edits don't change old entries
            $table->string('topic_en')->nullable();
            $table->string('kind', 10);                               // article | poem
            $table->string('name', 100);
            $table->string('email', 190);
            $table->string('phone', 15);                              // E.164 without "+"
            $table->string('phone_country', 2);
            $table->mediumText('body')->nullable();
            $table->string('file_path')->nullable();
            $table->string('file_name', 200)->nullable();
            $table->string('file_mime', 100)->nullable();
            $table->unsignedInteger('file_size')->nullable();
            $table->string('status', 12)->default('new');             // new | shortlisted | accepted | rejected
            $table->text('admin_note')->nullable();
            // where the reader was when sending it
            $table->string('city', 100)->nullable();
            $table->string('state', 100)->nullable();
            $table->string('country', 100)->nullable();
            $table->string('ip', 45)->nullable();
            $table->timestamps();
            $table->index(['contribution_period_id', 'status']);
        });

        Schema::create('app_settings', function (Blueprint $table) {
            $table->id();
            $table->string('name', 60)->unique();
            $table->text('value')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['app_settings', 'contributions', 'contribution_periods', 'user_blocks', 'comment_reports', 'issue_comments', 'issue_likes', 'otp_codes'] as $t) {
            Schema::dropIfExists($t);
        }
        Schema::create('otp_codes', function (Blueprint $table) {
            $table->id();
            $table->string('phone', 15);
            $table->string('code_hash');
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('used_at')->nullable();
            $table->string('ip', 45)->nullable();
            $table->timestamps();
            $table->index(['phone', 'created_at']);
        });
        Schema::table('app_users', fn (Blueprint $table) => $table->dropColumn(['contact_phone', 'comments_blocked_at']));
        Schema::table('issues', function (Blueprint $table) {
            $table->dropIndex(['section', 'status', 'sort_order']);
            $table->dropColumn(['section', 'author']);
        });
    }
};
