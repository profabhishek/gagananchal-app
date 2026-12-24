<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** Entries are invited in two separate ways: for a two-month issue (no topic), or on a topic (no months). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('contribution_topics', function (Blueprint $table) {
            $table->id();
            $table->string('title_hi', 200);
            $table->string('title_en', 200);
            $table->boolean('is_open')->default(false);
            $table->date('last_date')->nullable();        // optional closing date (included)
            $table->timestamp('notified_at')->nullable();
            $table->timestamps();
        });

        Schema::table('contributions', function (Blueprint $table) {
            $table->unsignedBigInteger('contribution_period_id')->nullable()->change();
            $table->unsignedTinyInteger('topic_no')->nullable()->change();
        });
        Schema::table('contributions', function (Blueprint $table) {
            $table->foreignId('contribution_topic_id')->nullable()->after('contribution_period_id')->constrained()->nullOnDelete();
        });

        // Topics typed for a period are kept in the new list, closed until the admin opens them.
        $seen = [];
        foreach (DB::table('contribution_periods')->whereNotNull('topics')->orderByDesc('year')->orderByDesc('start_month')->pluck('topics') as $json) {
            foreach (json_decode($json, true) ?: [] as $t) {
                $hi = trim((string) ($t['hi'] ?? '')) ?: trim((string) ($t['en'] ?? ''));
                $en = trim((string) ($t['en'] ?? '')) ?: $hi;
                if ($hi === '' || isset($seen[$hi])) {
                    continue;
                }
                $seen[$hi] = true;
                DB::table('contribution_topics')->insert(['title_hi' => $hi, 'title_en' => $en, 'is_open' => false, 'created_at' => now(), 'updated_at' => now()]);
            }
        }
    }

    public function down(): void
    {
        // the two columns stay nullable, so entries sent on a topic are not lost
        Schema::table('contributions', fn (Blueprint $table) => $table->dropConstrainedForeignId('contribution_topic_id'));
        Schema::dropIfExists('contribution_topics');
    }
};
