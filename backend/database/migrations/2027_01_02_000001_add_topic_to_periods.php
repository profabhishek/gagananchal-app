<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** An issue (two months) can have one fixed topic: everything sent for that issue comes under it. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('contribution_periods', function (Blueprint $table) {
            $table->string('topic_hi', 200)->nullable()->after('is_open');
            $table->string('topic_en', 200)->nullable()->after('topic_hi');
        });

        // ICCR's topic for March–April 2027, also for what was already sent for that issue
        $topic = ['topic_hi' => 'गिरमिटिया देशों में भारत', 'topic_en' => 'India in the Girmitiya Countries'];
        $id = DB::table('contribution_periods')->where('year', 2027)->where('start_month', 3)->value('id');
        if ($id) {
            DB::table('contribution_periods')->where('id', $id)->update($topic);
            DB::table('contributions')->where('contribution_period_id', $id)->whereNull('topic_hi')->update($topic);
        }

        // The Information Form is no longer shown in the app. Admin → Entries can switch it on again.
        DB::table('app_settings')->updateOrInsert(['name' => 'submit_scholar_form'], ['value' => '0', 'created_at' => now(), 'updated_at' => now()]);
    }

    public function down(): void
    {
        Schema::table('contribution_periods', fn (Blueprint $table) => $table->dropColumn(['topic_hi', 'topic_en']));
        DB::table('app_settings')->where('name', 'submit_scholar_form')->update(['value' => '1']);
    }
};
