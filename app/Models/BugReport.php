<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable([
    'bug_code',
    'reporter_initial',
    'application_id',
    'test_session_id',
    'module_id',
    'discovered_date',
    'platform',
    'environment',
    'app_version',
    'build_number',
    'release_version',
    'build_version',
    'is_context_overridden',
    'title',
    'description',
    'preconditions',
    'expected_result',
    'actual_result',
    'suspected_area',
    'suspected_cause',
    'severity',
    'priority',
    'status',
    'device_name',
    'os_name',
    'os_version',
    'browser_name',
    'browser_version',
])]
class BugReport extends Model
{
    use HasFactory, SoftDeletes;

    public const PLATFORMS = ['website', 'android', 'ios'];

    public const ENVIRONMENTS = ['production', 'pre_production'];

    public const SEVERITIES = ['critical', 'high', 'medium', 'low'];

    public const PRIORITIES = ['high', 'medium', 'low'];

    public const STATUSES = ['open', 'in_progress', 'fixed', 'retest', 'closed'];

    public const SUSPECTED_AREAS = [
        'frontend',
        'backend',
        'database',
        'api_integration',
        'infrastructure',
        'unknown',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'discovered_date' => 'date:Y-m-d',
            'is_context_overridden' => 'boolean',
        ];
    }

    /**
     * Most urgent first: priority, then severity, then bug code.
     *
     * @param  Builder<BugReport>  $query
     */
    #[Scope]
    protected function orderByUrgency(Builder $query): void
    {
        $query
            ->orderByRaw("CASE priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END")
            ->orderByRaw("CASE severity WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END")
            ->orderBy('bug_code');
    }

    /**
     * @return BelongsTo<Application, $this>
     */
    public function application(): BelongsTo
    {
        return $this->belongsTo(Application::class);
    }

    /**
     * @return BelongsTo<TestSession, $this>
     */
    public function testSession(): BelongsTo
    {
        return $this->belongsTo(TestSession::class);
    }

    /**
     * @return BelongsTo<Module, $this>
     */
    public function module(): BelongsTo
    {
        return $this->belongsTo(Module::class);
    }

    /**
     * @return HasMany<BugStep, $this>
     */
    public function steps(): HasMany
    {
        return $this->hasMany(BugStep::class)->orderBy('step_number');
    }

    /**
     * @return HasMany<BugEvidence, $this>
     */
    public function evidences(): HasMany
    {
        return $this->hasMany(BugEvidence::class)->orderBy('sort_order')->orderBy('id');
    }
}
