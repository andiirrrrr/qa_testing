<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Reverse hierarchy from Application -> Module
     * to Module -> Application (and add module_id to test_sessions).
     * Existing records are migrated safely without data loss.
     */
    public function up(): void
    {
        // 1. Add nullable module_id to applications and test_sessions
        Schema::table('applications', function (Blueprint $table) {
            $table->foreignId('module_id')
                ->nullable()
                ->after('id')
                ->constrained('modules')
                ->restrictOnDelete();
            $table->index(['module_id', 'deleted_at']);
        });

        Schema::table('test_sessions', function (Blueprint $table) {
            $table->foreignId('module_id')
                ->nullable()
                ->after('id')
                ->constrained('modules')
                ->restrictOnDelete();
            $table->index(['module_id', 'application_id']);
        });

        // 2. Backfill module_id on applications using existing modules / bug_reports
        $applications = DB::table('applications')->get(['id']);
        foreach ($applications as $app) {
            $moduleId = DB::table('bug_reports')
                ->where('application_id', $app->id)
                ->orderBy('id')
                ->value('module_id');

            if (! $moduleId) {
                $moduleId = DB::table('modules')
                    ->where('application_id', $app->id)
                    ->orderBy('id')
                    ->value('id');
            }

            if ($moduleId) {
                DB::table('applications')
                    ->where('id', $app->id)
                    ->update(['module_id' => $moduleId]);
            }
        }

        // 3. Backfill module_id on test_sessions from their application (or first bug_report)
        $sessions = DB::table('test_sessions')->get(['id', 'application_id']);
        foreach ($sessions as $session) {
            $moduleId = DB::table('bug_reports')
                ->where('test_session_id', $session->id)
                ->orderBy('id')
                ->value('module_id');

            if (! $moduleId) {
                $moduleId = DB::table('applications')
                    ->where('id', $session->application_id)
                    ->value('module_id');
            }

            if ($moduleId) {
                DB::table('test_sessions')
                    ->where('id', $session->id)
                    ->update(['module_id' => $moduleId]);
            }
        }

        // 4. Drop application_id foreign key, indexes, and column from modules
        Schema::table('modules', function (Blueprint $table) {
            $table->dropForeign(['application_id']);
            $table->dropIndex(['application_id', 'name']);
            $table->dropIndex(['application_id', 'deleted_at']);
            $table->dropColumn('application_id');
            $table->index('name');
        });
    }

    public function down(): void
    {
        Schema::table('modules', function (Blueprint $table) {
            $table->dropIndex(['name']);
            $table->foreignId('application_id')
                ->nullable()
                ->after('id')
                ->constrained('applications')
                ->restrictOnDelete();
            $table->index(['application_id', 'name']);
            $table->index(['application_id', 'deleted_at']);
        });

        $applications = DB::table('applications')->whereNotNull('module_id')->get(['id', 'module_id']);
        foreach ($applications as $app) {
            DB::table('modules')
                ->where('id', $app->module_id)
                ->whereNull('application_id')
                ->update(['application_id' => $app->id]);
        }

        Schema::table('test_sessions', function (Blueprint $table) {
            $table->dropForeign(['module_id']);
            $table->dropIndex(['module_id', 'application_id']);
            $table->dropColumn('module_id');
        });

        Schema::table('applications', function (Blueprint $table) {
            $table->dropForeign(['module_id']);
            $table->dropIndex(['module_id', 'deleted_at']);
            $table->dropColumn('module_id');
        });
    }
};
