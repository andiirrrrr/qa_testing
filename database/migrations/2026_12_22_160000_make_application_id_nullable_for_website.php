<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('test_sessions', function (Blueprint $table): void {
            $table->foreignId('application_id')->nullable()->change();
        });

        Schema::table('bug_reports', function (Blueprint $table): void {
            $table->foreignId('application_id')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('bug_reports', function (Blueprint $table): void {
            $table->foreignId('application_id')->nullable(false)->change();
        });

        Schema::table('test_sessions', function (Blueprint $table): void {
            $table->foreignId('application_id')->nullable(false)->change();
        });
    }
};
