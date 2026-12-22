<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['bug_report_id', 'step_number', 'instruction'])]
class BugStep extends Model
{
    use HasFactory;

    /**
     * @return BelongsTo<BugReport, $this>
     */
    public function bugReport(): BelongsTo
    {
        return $this->belongsTo(BugReport::class);
    }
}
