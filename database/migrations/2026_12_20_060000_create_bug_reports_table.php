<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bug_reports', function (Blueprint $table) {
            $table->id();
            $table->string('bug_code', 32)->unique();
            $table->foreignId('application_id')->constrained('applications')->restrictOnDelete();
            $table->foreignId('test_session_id')->constrained('test_sessions')->restrictOnDelete();
            $table->foreignId('module_id')->constrained('modules')->restrictOnDelete();
            $table->date('discovered_date');

            // Inherited from Test Session (with optional limited override)
            $table->enum('platform', ['website', 'android', 'ios']);
            $table->enum('environment', ['production', 'pre_production']);
            $table->string('app_version', 60)->nullable();
            $table->string('build_number', 60)->nullable();
            $table->string('release_version', 60)->nullable();
            $table->string('build_version', 60)->nullable();
            $table->boolean('is_context_overridden')->default(false);

            // Bug Details
            $table->string('title', 200);
            $table->text('description');
            $table->text('preconditions')->nullable();
            $table->text('expected_result');
            $table->text('actual_result');

            // Initial QA Bug Analysis (optional, not confirmed root cause)
            $table->enum('suspected_area', [
                'frontend',
                'backend',
                'database',
                'api_integration',
                'infrastructure',
                'unknown',
            ])->nullable();
            $table->text('suspected_cause')->nullable();

            // Severity, Priority, and personal status
            $table->enum('severity', ['critical', 'high', 'medium', 'low'])->default('medium');
            $table->enum('priority', ['high', 'medium', 'low'])->default('medium');
            $table->enum('status', ['open', 'in_progress', 'fixed', 'retest', 'closed'])->default('open');

            // Device & Browser Information (optional)
            $table->string('device_name', 120)->nullable();
            $table->string('os_name', 80)->nullable();
            $table->string('os_version', 60)->nullable();
            $table->string('browser_name', 80)->nullable();
            $table->string('browser_version', 60)->nullable();

            $table->timestamps();
            $table->softDeletes();

            $table->index(['application_id', 'module_id']);
            $table->index('test_session_id');
            $table->index(['platform', 'environment']);
            $table->index('severity');
            $table->index('priority');
            $table->index('status');
            $table->index('discovered_date');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bug_reports');
    }
};
