<?php

namespace App\Services;

use App\Models\BugEvidence;
use App\Models\BugReport;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class EvidenceService
{
    public function __construct(
        private readonly ImageOptimizationService $imageOptimizer,
        private readonly SettingsService $settingsService,
    ) {}

    public function store(
        BugReport $bugReport,
        UploadedFile $file,
        ?User $user,
        ?string $title = null,
        ?string $caption = null,
    ): BugEvidence {
        $prefs = $this->settingsService->getPreferences($user);
        $processed = $this->imageOptimizer->processUpload(
            $file,
            $prefs['webp_quality'],
            $prefs['max_image_dimension'],
        );

        $storedFileName = Str::uuid()->toString().'.'.$processed['stored_format'];
        $appFolder = $bugReport->application_id ? (string) $bugReport->application_id : 'website';
        $relativePath = "evidences/{$appFolder}/{$bugReport->id}/{$storedFileName}";

        Storage::disk('local')->put($relativePath, $processed['binary']);

        try {
            return DB::transaction(function () use ($bugReport, $processed, $storedFileName, $relativePath, $title, $caption): BugEvidence {
                $maxOrder = (int) BugEvidence::query()
                    ->where('bug_report_id', $bugReport->id)
                    ->lockForUpdate()
                    ->max('sort_order');

                $nextOrder = $maxOrder + 1;
                $defaultTitle = trim((string) pathinfo($processed['original_file_name'], PATHINFO_FILENAME));
                $finalTitle = trim((string) $title) !== ''
                    ? trim((string) $title)
                    : ($defaultTitle !== '' ? mb_substr($defaultTitle, 0, 180) : sprintf('Screenshot %02d', $nextOrder));

                return BugEvidence::create([
                    'bug_report_id' => $bugReport->id,
                    'title' => mb_substr($finalTitle, 0, 180),
                    'caption' => $caption !== null && trim($caption) !== '' ? trim($caption) : null,
                    'original_file_name' => $processed['original_file_name'],
                    'stored_file_name' => $storedFileName,
                    'file_path' => $relativePath,
                    'original_format' => $processed['original_format'],
                    'stored_format' => $processed['stored_format'],
                    'mime_type' => $processed['mime_type'],
                    'original_size' => $processed['original_size'],
                    'compressed_size' => $processed['compressed_size'],
                    'width' => $processed['width'],
                    'height' => $processed['height'],
                    'sort_order' => $nextOrder,
                    'optimization_status' => $processed['optimization_status'],
                ]);
            });
        } catch (\Throwable $e) {
            Storage::disk('local')->delete($relativePath);
            throw $e;
        }
    }

    public function replaceFile(BugEvidence $evidence, UploadedFile $file, ?User $user): BugEvidence
    {
        $bugReport = $evidence->bugReport;
        $prefs = $this->settingsService->getPreferences($user);
        $processed = $this->imageOptimizer->processUpload(
            $file,
            $prefs['webp_quality'],
            $prefs['max_image_dimension'],
        );

        $oldPath = $evidence->file_path;
        $storedFileName = Str::uuid()->toString().'.'.$processed['stored_format'];
        $appFolder = $bugReport->application_id ? (string) $bugReport->application_id : 'website';
        $newPath = "evidences/{$appFolder}/{$bugReport->id}/{$storedFileName}";

        Storage::disk('local')->put($newPath, $processed['binary']);

        try {
            $evidence->update([
                'original_file_name' => $processed['original_file_name'],
                'stored_file_name' => $storedFileName,
                'file_path' => $newPath,
                'original_format' => $processed['original_format'],
                'stored_format' => $processed['stored_format'],
                'mime_type' => $processed['mime_type'],
                'original_size' => $processed['original_size'],
                'compressed_size' => $processed['compressed_size'],
                'width' => $processed['width'],
                'height' => $processed['height'],
                'optimization_status' => $processed['optimization_status'],
            ]);
        } catch (\Throwable $e) {
            Storage::disk('local')->delete($newPath);
            throw $e;
        }

        if ($oldPath && $oldPath !== $newPath) {
            Storage::disk('local')->delete($oldPath);
        }

        return $evidence->fresh();
    }

    /**
     * Reorder evidences atomically so sort_order stays strictly sequential (1..N).
     *
     * @param  array<int, int>  $orderedIds
     */
    public function reorder(BugReport $bugReport, array $orderedIds): void
    {
        DB::transaction(function () use ($bugReport, $orderedIds): void {
            $existingIds = BugEvidence::query()
                ->where('bug_report_id', $bugReport->id)
                ->lockForUpdate()
                ->orderBy('sort_order')
                ->orderBy('id')
                ->pluck('id')
                ->all();

            $filtered = array_values(array_unique(array_intersect($orderedIds, $existingIds)));
            $remaining = array_values(array_diff($existingIds, $filtered));
            $finalOrder = array_merge($filtered, $remaining);

            foreach ($finalOrder as $index => $evidenceId) {
                BugEvidence::query()
                    ->where('id', $evidenceId)
                    ->where('bug_report_id', $bugReport->id)
                    ->update(['sort_order' => $index + 1]);
            }
        });
    }

    public function delete(BugEvidence $evidence): void
    {
        $bugReportId = $evidence->bug_report_id;
        $path = $evidence->file_path;

        DB::transaction(function () use ($evidence, $bugReportId): void {
            $evidence->delete();

            // Re-sequence remaining evidences cleanly
            $remaining = BugEvidence::query()
                ->where('bug_report_id', $bugReportId)
                ->lockForUpdate()
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get(['id']);

            foreach ($remaining as $index => $item) {
                BugEvidence::query()
                    ->where('id', $item->id)
                    ->update(['sort_order' => $index + 1]);
            }
        });

        if ($path) {
            Storage::disk('local')->delete($path);
        }
    }
}
