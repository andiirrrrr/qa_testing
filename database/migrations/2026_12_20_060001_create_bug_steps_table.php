<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bug_steps', function (Blueprint $table) {
            $table->id();
            $table->foreignId('bug_report_id')->constrained('bug_reports')->cascadeOnDelete();
            $table->unsignedInteger('step_number');
            $table->text('instruction');
            $table->timestamps();

            $table->index(['bug_report_id', 'step_number']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bug_steps');
    }
};
