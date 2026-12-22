<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable(['module_id', 'code', 'name', 'description', 'website_url', 'notes'])]
class Application extends Model
{
    use HasFactory, SoftDeletes;

    /**
     * @return BelongsTo<Module, $this>
     */
    public function module(): BelongsTo
    {
        return $this->belongsTo(Module::class);
    }

    /**
     * @return HasMany<TestSession, $this>
     */
    public function testSessions(): HasMany
    {
        return $this->hasMany(TestSession::class)->orderByDesc('testing_date');
    }

    /**
     * @return HasMany<BugReport, $this>
     */
    public function bugReports(): HasMany
    {
        return $this->hasMany(BugReport::class)->orderByDesc('id');
    }
}
