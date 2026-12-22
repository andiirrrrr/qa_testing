<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('applications', function (Blueprint $table) {
            $table->id();
            $table->string('code', 40)->nullable()->unique();
            $table->string('name', 150);
            $table->text('description')->nullable();
            $table->enum('type', ['website', 'mobile', 'other'])->default('website');
            $table->string('website_url', 255)->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['type', 'deleted_at']);
            $table->index('name');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('applications');
    }
};
