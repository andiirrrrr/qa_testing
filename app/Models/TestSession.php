<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable([
    'module_id',
    'application_id',
    'session_code',
    'name',
    'testing_date',
    'platform',
    'environment',
    'app_version',
    'build_number',
    'release_version',
    'build_version',
    'start_time',
    'end_time',
    'notes',
])]
class TestSession extends Model
{
    use HasFactory, SoftDeletes;

    public const PLATFORMS = ['website', 'android', 'ios'];

    public const ENVIRONMENTS = ['production', 'pre_production'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'testing_date' => 'date:Y-m-d',
        ];
    }

    /**
     * @return BelongsTo<Module, $this>
     */
    public function module(): BelongsTo
    {
        return $this->belongsTo(Module::class);
    }

    /**
     * @return BelongsTo<Application, $this>
     */
    public function application(): BelongsTo
    {
        return $this->belongsTo(Application::class);
    }

    /**
     * @return HasMany<BugReport, $this>
     */
    public function bugReports(): HasMany
    {
        return $this->hasMany(BugReport::class)->orderByDesc('id');
    }
}
