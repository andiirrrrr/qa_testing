<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('bug_reports', 'reporter_initial')) {
            Schema::table('bug_reports', function (Blueprint $table): void {
                $table->string('reporter_initial', 6)->nullable()->after('bug_code');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('bug_reports', 'reporter_initial')) {
            Schema::table('bug_reports', function (Blueprint $table): void {
                $table->dropColumn('reporter_initial');
            });
        }
    }
};
