<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable([
    'generated_by',
    'report_code',
    'report_name',
    'report_type',
    'export_format',
    'generated_at',
    'filter_config',
    'selected_modules',
    'selected_bug_ids',
    'report_options',
    'snapshot_summary',
    'file_path',
    'original_file_name',
    'file_size',
])]
#[Hidden(['file_path'])]
class QaReport extends Model
{
    use HasFactory, SoftDeletes;

    public const REPORT_TYPES = ['summary', 'individual'];

    public const EXPORT_FORMATS = ['pdf', 'docx', 'xlsx'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'generated_at' => 'datetime',
            'filter_config' => 'array',
            'selected_modules' => 'array',
            'selected_bug_ids' => 'array',
            'report_options' => 'array',
            'snapshot_summary' => 'array',
            'file_size' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function generator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'generated_by');
    }
}
