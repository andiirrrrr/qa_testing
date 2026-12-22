<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable(['code', 'name', 'description', 'notes'])]
class Module extends Model
{
    use HasFactory, SoftDeletes;

    /**
     * @return HasMany<Application, $this>
     */
    public function applications(): HasMany
    {
        return $this->hasMany(Application::class)->orderBy('name');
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
