<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Smriti Ke Sandarbh Se entries: the author's name in Hindi, the country, and the special issue they were printed in. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('issues', function (Blueprint $table) {
            $table->string('author_hi', 150)->nullable()->after('author');
            $table->char('country', 2)->nullable()->after('author_hi');
            $table->string('source_title', 150)->nullable()->after('country');
        });
    }

    public function down(): void
    {
        Schema::table('issues', function (Blueprint $table) {
            $table->dropColumn(['author_hi', 'country', 'source_title']);
        });
    }
};
