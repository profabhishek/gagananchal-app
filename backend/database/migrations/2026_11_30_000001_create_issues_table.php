<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('issues', function (Blueprint $table) {
            $table->id();
            $table->string('title');                       // e.g. Gagananchal Vol-49 Issue 2-3 (March-June) 2026
            $table->string('title_hi')->nullable();        // optional Hindi title shown in the app
            $table->unsignedSmallInteger('volume')->nullable();
            $table->string('issue_no', 20)->nullable();    // "2-3", "1", "6"
            $table->string('period', 60)->nullable();      // "March-June"
            $table->unsignedSmallInteger('year')->nullable();
            $table->boolean('is_special')->default(false); // special issues (visheshank)
            $table->date('released_on')->nullable();       // date it was published on the website
            $table->string('source_url', 500)->nullable(); // original PDF on iccr.gov.in
            $table->string('cover_path')->nullable();
            $table->unsignedSmallInteger('page_count')->default(0);
            $table->string('status', 20)->default('draft'); // draft | ready | published
            $table->unsignedInteger('sort_order')->default(0); // higher = newer, shown first
            $table->timestamp('published_at')->nullable();
            $table->timestamps();

            $table->index(['status', 'sort_order']);
            $table->index('year');
            $table->index('volume');
            $table->unique('source_url');
        });

        Schema::create('issue_pages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('issue_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('page_no');
            $table->string('image_path');
            $table->string('thumb_path');
            $table->unsignedSmallInteger('width');
            $table->unsignedSmallInteger('height');
            $table->timestamps();

            $table->unique(['issue_id', 'page_no']);
        });

        Schema::create('devices', function (Blueprint $table) {
            $table->id();
            $table->string('push_token', 200)->unique(); // Expo push token
            $table->string('platform', 10)->nullable();   // android | ios
            $table->string('locale', 5)->nullable();
            $table->timestamp('last_seen_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('devices');
        Schema::dropIfExists('issue_pages');
        Schema::dropIfExists('issues');
    }
};
