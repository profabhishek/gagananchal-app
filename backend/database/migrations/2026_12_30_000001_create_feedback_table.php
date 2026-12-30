<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Feedback and suggestions on the last few issues, sent from the app's Profile tab. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('feedback', function (Blueprint $table) {
            $table->id();
            $table->string('ref_no', 20)->nullable()->unique();
            // deleting the account also deletes its feedback; deleting an issue keeps the feedback with the issue's name
            $table->foreignId('app_user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('issue_id')->nullable()->constrained()->nullOnDelete();
            $table->string('issue_hi', 255);
            $table->string('issue_en', 255);
            $table->string('name', 100);
            $table->string('email', 190);
            $table->string('phone', 20);
            $table->char('phone_country', 2);
            $table->text('message');
            $table->string('city', 100)->nullable();
            $table->string('state', 100)->nullable();
            $table->string('country', 100)->nullable();
            $table->string('ip', 45)->nullable();
            $table->timestamp('read_at')->nullable();   // opened by the admin
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('feedback');
    }
};
