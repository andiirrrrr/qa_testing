<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('applications', 'type')) {
            return;
        }

        Schema::table('applications', function (Blueprint $table): void {
            $table->dropIndex(['type', 'deleted_at']);
            $table->dropColumn('type');
        });
    }

    public function down(): void
    {
        if (Schema::hasColumn('applications', 'type')) {
            return;
        }

        Schema::table('applications', function (Blueprint $table): void {
            $table->enum('type', ['website', 'mobile', 'other'])->default('website')->after('description');
            $table->index(['type', 'deleted_at']);
        });
    }
};
