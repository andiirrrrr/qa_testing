<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bug_evidences', function (Blueprint $table) {
            $table->id();
            $table->foreignId('bug_report_id')->constrained('bug_reports')->cascadeOnDelete();
            $table->string('title', 180);
            $table->text('caption')->nullable();
            $table->string('original_file_name', 255);
            $table->string('stored_file_name', 120);
            $table->string('file_path', 255);
            $table->string('original_format', 20);
            $table->string('stored_format', 20);
            $table->string('mime_type', 80);
            $table->unsignedBigInteger('original_size');
            $table->unsignedBigInteger('compressed_size');
            $table->unsignedInteger('width');
            $table->unsignedInteger('height');
            $table->unsignedInteger('sort_order')->default(1);
            $table->enum('optimization_status', ['pending', 'completed', 'skipped', 'failed'])->default('completed');
            $table->timestamps();

            $table->index(['bug_report_id', 'sort_order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bug_evidences');
    }
};
