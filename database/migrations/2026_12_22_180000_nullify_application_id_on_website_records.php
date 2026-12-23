<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('test_sessions')
            ->where('platform', 'website')
            ->whereNotNull('application_id')
            ->update(['application_id' => null]);

        DB::table('bug_reports')
            ->where('platform', 'website')
            ->whereNotNull('application_id')
            ->update(['application_id' => null]);
    }

    public function down(): void
    {
        // Irreversible data cleanup: prior application_id values on website records are not retained.
    }
};
