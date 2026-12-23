<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'bug_report_id',
    'title',
    'caption',
    'original_file_name',
    'stored_file_name',
    'file_path',
    'original_format',
    'stored_format',
    'mime_type',
    'original_size',
    'compressed_size',
    'width',
    'height',
    'sort_order',
    'optimization_status',
])]
#[Hidden(['file_path', 'stored_file_name'])]
class BugEvidence extends Model
{
    use HasFactory;

    protected $table = 'bug_evidences';

    protected $appends = ['image_url', 'image_number'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'original_size' => 'integer',
            'compressed_size' => 'integer',
            'width' => 'integer',
            'height' => 'integer',
            'sort_order' => 'integer',
        ];
    }

    /**
     * Evidence of a soft-deleted bug report must not be reachable through any route.
     */
    public function resolveRouteBindingQuery($query, $value, $field = null)
    {
        return parent::resolveRouteBindingQuery($query, $value, $field)->whereHas('bugReport');
    }

    /**
     * @return BelongsTo<BugReport, $this>
     */
    public function bugReport(): BelongsTo
    {
        return $this->belongsTo(BugReport::class);
    }

    public function getImageUrlAttribute(): string
    {
        return url("/evidences/{$this->id}/file").'?v='.($this->updated_at?->timestamp ?? 0);
    }

    public function getImageNumberAttribute(): string
    {
        return sprintf('Gambar %02d', $this->sort_order);
    }
}
