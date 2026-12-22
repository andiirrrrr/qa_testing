<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('modules', 'code')) {
            Schema::table('modules', function (Blueprint $table): void {
                $table->string('code', 20)->nullable()->unique()->after('id');
            });
        }

        Schema::table('id_sequences', function (Blueprint $table): void {
            $table->string('prefix', 64)->change();
        });

        Schema::table('bug_reports', function (Blueprint $table): void {
            $table->string('bug_code', 64)->change();
        });
    }

    public function down(): void
    {
        if (Schema::hasColumn('modules', 'code')) {
            Schema::table('modules', function (Blueprint $table): void {
                $table->dropUnique(['code']);
                $table->dropColumn('code');
            });
        }

        Schema::table('id_sequences', function (Blueprint $table): void {
            $table->string('prefix', 16)->change();
        });

        Schema::table('bug_reports', function (Blueprint $table): void {
            $table->string('bug_code', 32)->change();
        });
    }
};
