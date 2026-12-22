<?php

namespace App\Services;

use App\Models\Application;
use App\Models\BugReport;
use App\Models\Module;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class BugCodeService
{
    public const PLATFORM_SEQUENCE_KEYS = [
        'website' => 'BUG_WEB',
        'android' => 'BUG_AND',
        'ios' => 'BUG_IOS',
    ];

    public function __construct(
        private readonly SequenceService $sequenceService,
        private readonly SettingsService $settingsService,
    ) {}

    public function sequenceKey(string $platform, ?string $entityCode = null): string
    {
        $base = self::PLATFORM_SEQUENCE_KEYS[$platform] ?? 'BUG_WEB';
        $cleanEntity = $this->sanitizeCode($entityCode);

        if ($cleanEntity !== '') {
            return substr("{$base}_{$cleanEntity}", 0, 64);
        }

        return $base;
    }

    /**
     * Resolve the entity code for Option 1 bug code format:
     * - Website  -> Module code (fallback: abbreviated module name)
     * - Android / iOS -> Application code (fallback: abbreviated app name, then module)
     */
    public function resolveEntityCode(string $platform, ?Module $module = null, ?Application $application = null): string
    {
        if ($platform !== 'website' && $application !== null) {
            $explicit = $this->sanitizeCode($application->code);
            if ($explicit !== '') {
                return $explicit;
            }

            return $this->deriveShortCode($application->name, 'APP');
        }

        if ($module !== null) {
            $explicit = $this->sanitizeCode($module->code);
            if ($explicit !== '') {
                return $explicit;
            }

            return $this->deriveShortCode($module->name, 'MOD');
        }

        return $platform === 'website' ? 'MOD' : 'APP';
    }

    public function sanitizeCode(?string $code): string
    {
        $clean = strtoupper(trim((string) $code));
        $clean = (string) preg_replace('/[^A-Z0-9\-_]/', '', $clean);

        return substr($clean, 0, 12);
    }

    /**
     * Derive a readable short code when no explicit code is set:
     * - "Human Resources" -> "HR"
     * - "Point of Sale" -> "POS"
     * - "Finance & Accounting" -> "FA"
     * - "Humvi" -> "HUM"
     */
    public function deriveShortCode(?string $name, string $fallback = 'GEN'): string
    {
        $cleaned = trim((string) $name);
        if ($cleaned === '') {
            return $fallback;
        }

        $stopWords = ['of', 'and', 'the', 'dan', 'di', 'ke', 'for'];
        $words = preg_split('/[^A-Za-z0-9]+/', $cleaned, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $meaningful = array_values(array_filter(
            $words,
            fn (string $w): bool => ! in_array(strtolower($w), $stopWords, true)
        ));

        if (count($meaningful) >= 2) {
            $initials = '';
            foreach (array_slice($meaningful, 0, 4) as $word) {
                $initials .= strtoupper($word[0]);
            }

            return $initials !== '' ? $initials : $fallback;
        }

        $single = strtoupper((string) preg_replace('/[^A-Za-z0-9]/', '', $meaningful[0] ?? $words[0] ?? ''));
        if ($single === '') {
            return $fallback;
        }

        return substr($single, 0, min(3, strlen($single)));
    }

    /**
     * Format a bug code using Option 1 settings:
     * - With entity code & year:  HMV-IOS-2026-0001 / HR-WEB-2026-0001
     * - With entity code only:    HMV-IOS-0001      / HR-WEB-0001
     * - Without entity code:      IOS-2026-0001     / WEB-2026-0001
     *
     * @param  array{prefix: string, separator: string, include_entity_code: bool, include_year: bool, digits: int}  $format
     */
    public function format(int $number, int $year, array $format, ?string $entityCode = null): string
    {
        $sep = $format['separator'];
        $parts = [];

        if (! empty($format['include_entity_code'])) {
            $cleanEntity = $this->sanitizeCode($entityCode);
            if ($cleanEntity !== '') {
                $parts[] = $cleanEntity;
            }
        }

        $parts[] = $format['prefix'];

        if (! empty($format['include_year'])) {
            $parts[] = (string) $year;
        }

        $parts[] = sprintf('%0'.$format['digits'].'d', $number);

        return implode($sep, $parts);
    }

    /**
     * Generate the next unique bug code for a new or duplicated bug report.
     */
    public function nextCode(
        ?User $user,
        string $platform,
        int $year,
        ?int $moduleId = null,
        ?int $applicationId = null,
    ): string {
        $format = $this->settingsService->getBugCodeFormatForPlatform($user, $platform);
        $entityCode = null;

        if (! empty($format['include_entity_code'])) {
            $module = $moduleId ? Module::find($moduleId) : null;
            $application = $applicationId ? Application::find($applicationId) : null;
            $entityCode = $this->resolveEntityCode($platform, $module, $application);
        }

        $seqKey = $this->sequenceKey($platform, $entityCode);
        $seqYear = ! empty($format['include_year']) ? $year : 0;
        $nextNumber = $this->sequenceService->nextNumber($seqKey, $seqYear);

        $code = $this->format($nextNumber, $year, $format, $entityCode);

        // Guard against unexpected collisions with legacy or cross-platform identical codes
        while (BugReport::withTrashed()->where('bug_code', $code)->exists()) {
            $nextNumber = $this->sequenceService->nextNumber($seqKey, $seqYear);
            $code = $this->format($nextNumber, $year, $format, $entityCode);
        }

        return $code;
    }

    /**
     * Apply a new bug code format across all active bug reports for a specific platform
     * and synchronize that platform's sequence counters safely without UNIQUE collisions.
     *
     * @param  array{prefix: string, separator: string, include_entity_code: bool, include_year: bool, digits: int}  $format
     * @return int Number of active bug reports updated for this platform
     */
    public function applyFormatToPlatform(string $platform, array $format, bool $resequence = false): int
    {
        $baseSeqKey = self::PLATFORM_SEQUENCE_KEYS[$platform] ?? 'BUG_WEB';

        return DB::transaction(function () use ($platform, $baseSeqKey, $format, $resequence): int {
            $targetBugs = BugReport::withTrashed()
                ->with(['module:id,name,code', 'application:id,name,code'])
                ->where('platform', $platform)
                ->orderBy('id')
                ->lockForUpdate()
                ->get(['id', 'bug_code', 'module_id', 'application_id', 'discovered_date', 'deleted_at']);

            if ($targetBugs->isEmpty()) {
                if ($resequence) {
                    DB::table('id_sequences')
                        ->where(function ($q) use ($baseSeqKey): void {
                            $q->where('prefix', $baseSeqKey)
                                ->orWhere('prefix', 'like', $baseSeqKey.'_%');
                        })
                        ->update(['last_number' => 0, 'updated_at' => now()]);
                }

                return 0;
            }

            // Codes currently owned by OTHER platforms must never be collided with
            $otherPlatformCodes = DB::table('bug_reports')
                ->where('platform', '!=', $platform)
                ->pluck('bug_code')
                ->all();
            $usedCodes = array_fill_keys($otherPlatformCodes, true);

            // Pass 1: move target platform rows to guaranteed-unique temporary codes
            foreach ($targetBugs as $bug) {
                $tempCode = 'TMP-'.$bug->id.'-'.Str::upper(Str::random(8));
                DB::table('bug_reports')
                    ->where('id', $bug->id)
                    ->update(['bug_code' => $tempCode]);
            }

            $activeBugs = $targetBugs->whereNull('deleted_at')->values();
            $trashedBugs = $targetBugs->whereNotNull('deleted_at')->values();

            $groupUsedNumbers = [];
            $groupMaxNumber = [];
            $groupNextCounter = [];

            // Pass 2: assign formatted codes to active bugs of this platform
            foreach ($activeBugs as $bug) {
                $year = $bug->discovered_date
                    ? Carbon::parse($bug->discovered_date)->year
                    : (int) now()->year;
                $entityCode = ! empty($format['include_entity_code'])
                    ? $this->resolveEntityCode($platform, $bug->module, $bug->application)
                    : null;

                $seqKey = $this->sequenceKey($platform, $entityCode);
                $seqYear = ! empty($format['include_year']) ? $year : 0;
                $groupKey = "{$seqKey}|{$seqYear}";

                $number = null;
                if (! $resequence && preg_match('/(\d+)$/', (string) $bug->bug_code, $matches)) {
                    $extracted = (int) $matches[1];
                    $candidateCode = $this->format($extracted, $year, $format, $entityCode);
                    if (
                        $extracted > 0
                        && empty($groupUsedNumbers[$groupKey][$extracted])
                        && ! isset($usedCodes[$candidateCode])
                    ) {
                        $number = $extracted;
                    }
                }

                if ($number === null) {
                    $candidate = ($groupNextCounter[$groupKey] ?? 0) + 1;
                    while (
                        ! empty($groupUsedNumbers[$groupKey][$candidate])
                        || isset($usedCodes[$this->format($candidate, $year, $format, $entityCode)])
                    ) {
                        $candidate++;
                    }
                    $number = $candidate;
                }

                $groupNextCounter[$groupKey] = max($groupNextCounter[$groupKey] ?? 0, $number);
                $groupUsedNumbers[$groupKey][$number] = true;
                $groupMaxNumber[$groupKey] = [
                    'seq_key' => $seqKey,
                    'seq_year' => $seqYear,
                    'max' => max($groupMaxNumber[$groupKey]['max'] ?? 0, $number),
                ];

                $newCode = $this->format($number, $year, $format, $entityCode);
                $usedCodes[$newCode] = true;

                DB::table('bug_reports')
                    ->where('id', $bug->id)
                    ->update(['bug_code' => $newCode]);
            }

            // Pass 3: keep soft-deleted codes when safe; otherwise tag uniquely
            foreach ($trashedBugs as $bug) {
                $targetCode = (string) $bug->bug_code;
                if ($targetCode === '' || isset($usedCodes[$targetCode])) {
                    $targetCode = 'DEL-'.$bug->id.'-'.Str::upper(Str::random(6));
                }
                $usedCodes[$targetCode] = true;

                DB::table('bug_reports')
                    ->where('id', $bug->id)
                    ->update(['bug_code' => $targetCode]);
            }

            // Pass 4: reset old counters for this platform and sync updated ones
            if ($resequence) {
                DB::table('id_sequences')
                    ->where(function ($q) use ($baseSeqKey): void {
                        $q->where('prefix', $baseSeqKey)
                            ->orWhere('prefix', 'like', $baseSeqKey.'_%');
                    })
                    ->update(['last_number' => 0, 'updated_at' => now()]);
            }

            foreach ($groupMaxNumber as $meta) {
                $this->sequenceService->setLastNumber($meta['seq_key'], $meta['seq_year'], $meta['max']);
            }

            return $activeBugs->count();
        });
    }
}
