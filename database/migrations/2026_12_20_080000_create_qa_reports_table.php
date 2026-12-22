<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('qa_reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('generated_by')->constrained('users')->restrictOnDelete();
            $table->string('report_code', 32)->unique();
            $table->string('report_name', 200);
            $table->enum('report_type', ['summary', 'individual']);
            $table->enum('export_format', ['pdf', 'docx', 'xlsx']);
            $table->dateTime('generated_at');

            $table->json('filter_config')->nullable();
            $table->json('selected_modules')->nullable();
            $table->json('selected_bug_ids')->nullable();
            $table->json('report_options')->nullable();
            $table->json('snapshot_summary')->nullable();

            $table->string('file_path', 255);
            $table->string('original_file_name', 255);
            $table->unsignedBigInteger('file_size')->default(0);

            $table->timestamps();
            $table->softDeletes();

            $table->index('generated_at');
            $table->index('export_format');
            $table->index('report_type');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('qa_reports');
    }
};
