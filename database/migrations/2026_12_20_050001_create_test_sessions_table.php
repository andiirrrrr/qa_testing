<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('test_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('application_id')->constrained('applications')->restrictOnDelete();
            $table->string('session_code', 32)->unique();
            $table->string('name', 180);
            $table->date('testing_date');
            $table->enum('platform', ['website', 'android', 'ios']);
            $table->enum('environment', ['production', 'pre_production']);
            $table->string('app_version', 60)->nullable();
            $table->string('build_number', 60)->nullable();
            $table->string('release_version', 60)->nullable();
            $table->string('build_version', 60)->nullable();
            $table->time('start_time')->nullable();
            $table->time('end_time')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['application_id', 'testing_date']);
            $table->index(['platform', 'environment']);
            $table->index('testing_date');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('test_sessions');
    }
};
