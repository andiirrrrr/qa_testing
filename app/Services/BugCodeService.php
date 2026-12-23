<?php

namespace App\Services;

use App\Models\BugReport;
use App\Models\Module;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class BugCodeService
{
    public const SEQUENCE_NAMESPACE = 'BUG';

    public function __construct(
        private readonly SequenceService $sequenceService,
        private readonly SettingsService $settingsService,
    ) {}

    public function sanitizeSegment(?string $value, string $fallback = '', int $maxLength = 12): string
    {
        $clean = strtoupper((string) preg_replace('/[^A-Za-z0-9]/', '', trim((string) $value)));
        if ($clean === '') {
            return $fallback;
        }

        return substr($clean, 0, $maxLength);
    }

    /**
     * Resolve module short code for bug code generation:
     * uses explicit module.code when set, otherwise derives a clean uppercase code
     * (e.g. "Human Resources" -> "HR", "Finance & Accounting" -> "FA", "Point of Sale" -> "PS").
     */
    public function resolveModuleCode(?Module $module): string
    {
        if ($module === null) {
            return 'MOD';
        }

        $explicit = $this->sanitizeSegment($module->code, '', 12);
        if ($explicit !== '') {
            return $explicit;
        }

        return $this->deriveShortCode($module->name, 'MOD');
    }

    public function deriveShortCode(?string $name, string $fallback = 'MOD'): string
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
     * @param  array{initial: string, platform_codes: array<string, string>, area_codes: array<string, string>, digits: int}  $format
     */
    public function resolvePlatformCode(string $platform, array $format): string
    {
        $default = match ($platform) {
            'ios' => 'APP',
            'android' => 'APK',
            default => 'WEB',
        };

        return $this->sanitizeSegment($format['platform_codes'][$platform] ?? $default, $default, 6);
    }

    /**
     * @param  array{initial: string, platform_codes: array<string, string>, area_codes: array<string, string>, digits: int}  $format
     */
    public function resolveAreaCode(?string $suspectedArea, array $format): string
    {
        $key = $suspectedArea ?: 'unknown';
        $default = match ($key) {
            'frontend' => 'FE',
            'backend' => 'BE',
            'database' => 'DB',
            'api_integration' => 'API',
            'infrastructure' => 'INF',
            default => 'UNK',
        };

        return $this->sanitizeSegment($format['area_codes'][$key] ?? $default, $default, 6);
    }

    public function sequenceKey(string $moduleCode, string $platformCode, string $areaCode): string
    {
        return substr(self::SEQUENCE_NAMESPACE.'_'.$moduleCode.$platformCode.$areaCode, 0, 64);
    }

    public function formatPeriod(string|\DateTimeInterface|null $discoveredDate): string
    {
        if ($discoveredDate === null || $discoveredDate === '') {
            return now()->format('ym');
        }

        return Carbon::parse($discoveredDate)->format('ym');
    }

    /**
     * Format a bug code as: {INITIAL}-{MODULE}{PLATFORM}{AREA}{YYMM}{SEQ}
     * Example: A-HRWEBFE26120001, A-POSAPPFE26120001, Z-POSAPKBE26120001
     *
     * @param  array{initial: string, platform_codes: array<string, string>, area_codes: array<string, string>, digits: int}  $format
     */
    public function format(
        string $initial,
        string $moduleCode,
        string $platformCode,
        string $areaCode,
        string $yymm,
        int $number,
        array $format,
    ): string {
        $cleanInitial = $this->sanitizeSegment($initial, $format['initial'] ?: 'A', 4);
        $seq = sprintf('%0'.$format['digits'].'d', $number);

        return "{$cleanInitial}-{$moduleCode}{$platformCode}{$areaCode}{$yymm}{$seq}";
    }

    /**
     * Build the base signature (without initial/seq) to detect when code-defining attributes change.
     *
     * @param  array{initial: string, platform_codes: array<string, string>, area_codes: array<string, string>, digits: int}  $format
     */
    public function resolveBugCodeComponents(
        ?User $user,
        ?string $initial,
        ?int $moduleId,
        string $platform,
        ?string $suspectedArea,
        string|\DateTimeInterface|null $discoveredDate,
    ): array {
        $format = $this->settingsService->getBugCodeFormat($user);
        $module = $moduleId ? Module::find($moduleId) : null;

        $resolvedInitial = $this->sanitizeSegment($initial, $format['initial'], 4);
        $moduleCode = $this->resolveModuleCode($module);
        $platformCode = $this->resolvePlatformCode($platform, $format);
        $areaCode = $this->resolveAreaCode($suspectedArea, $format);
        $yymm = $this->formatPeriod($discoveredDate);

        return [
            'format' => $format,
            'initial' => $resolvedInitial,
            'module_code' => $moduleCode,
            'platform_code' => $platformCode,
            'area_code' => $areaCode,
            'yymm' => $yymm,
            'seq_key' => $this->sequenceKey($moduleCode, $platformCode, $areaCode),
            'seq_period' => (int) $yymm,
        ];
    }

    /**
     * Generate the next unique bug code in format {INITIAL}-{MODULE}{PLATFORM}{AREA}{YYMM}{SEQ}.
     */
    public function nextCode(
        ?User $user,
        ?string $initial,
        int $moduleId,
        string $platform,
        ?string $suspectedArea,
        string|\DateTimeInterface|null $discoveredDate,
    ): string {
        $parts = $this->resolveBugCodeComponents(
            $user,
            $initial,
            $moduleId,
            $platform,
            $suspectedArea,
            $discoveredDate,
        );

        $nextNumber = $this->sequenceService->nextNumber($parts['seq_key'], $parts['seq_period']);
        $code = $this->format(
            $parts['initial'],
            $parts['module_code'],
            $parts['platform_code'],
            $parts['area_code'],
            $parts['yymm'],
            $nextNumber,
            $parts['format'],
        );

        while (BugReport::withTrashed()->where('bug_code', $code)->exists()) {
            $nextNumber = $this->sequenceService->nextNumber($parts['seq_key'], $parts['seq_period']);
            $code = $this->format(
                $parts['initial'],
                $parts['module_code'],
                $parts['platform_code'],
                $parts['area_code'],
                $parts['yymm'],
                $nextNumber,
                $parts['format'],
            );
        }

        return $code;
    }

    /**
     * Determine whether an existing bug's code matches the requested initial and body signature.
     */
    public function matchesSignature(
        string $existingCode,
        ?User $user,
        ?string $initial,
        int $moduleId,
        string $platform,
        ?string $suspectedArea,
        string|\DateTimeInterface|null $discoveredDate,
    ): bool {
        $parts = $this->resolveBugCodeComponents(
            $user,
            $initial,
            $moduleId,
            $platform,
            $suspectedArea,
            $discoveredDate,
        );

        $prefix = preg_quote(
            "{$parts['initial']}-{$parts['module_code']}{$parts['platform_code']}{$parts['area_code']}{$parts['yymm']}",
            '/'
        );
        $digits = $parts['format']['digits'];

        return (bool) preg_match("/^{$prefix}\\d{{$digits}}$/", $existingCode);
    }

    /**
     * Apply the new bug code format across all active bug reports
     * and synchronize sequence counters safely without UNIQUE collisions.
     *
     * @param  array{initial: string, platform_codes: array<string, string>, area_codes: array<string, string>, digits: int}  $format
     * @return int Number of active bug reports updated
     */
    public function applyFormatToAll(
        array $format,
        bool $applyInitialToAll = true,
        bool $resequence = false,
    ): int {
        return DB::transaction(function () use ($format, $applyInitialToAll, $resequence): int {
            $allBugs = BugReport::withTrashed()
                ->with(['module:id,name,code'])
                ->orderBy('id')
                ->lockForUpdate()
                ->get(['id', 'bug_code', 'reporter_initial', 'module_id', 'platform', 'suspected_area', 'discovered_date', 'deleted_at']);

            if ($allBugs->isEmpty()) {
                if ($resequence) {
                    DB::table('id_sequences')
                        ->where('prefix', 'like', self::SEQUENCE_NAMESPACE.'_%')
                        ->update(['last_number' => 0, 'updated_at' => now()]);
                }

                return 0;
            }

            // Pass 1: move all rows to unique temporary codes so UNIQUE constraint never blocks updates
            foreach ($allBugs as $bug) {
                $tempCode = 'TMP-'.$bug->id.'-'.Str::upper(Str::random(8));
                DB::table('bug_reports')
                    ->where('id', $bug->id)
                    ->update(['bug_code' => $tempCode]);
            }

            $activeBugs = $allBugs->whereNull('deleted_at')->values();
            $trashedBugs = $allBugs->whereNotNull('deleted_at')->values();

            $usedCodes = [];
            $groupUsedNumbers = [];
            $groupMaxNumber = [];
            $groupNextCounter = [];

            // Pass 2: assign new formatted codes to every active bug
            foreach ($activeBugs as $bug) {
                $initial = $this->resolveInitialForBulkUpdate($bug, $format['initial'], $applyInitialToAll);
                $moduleCode = $this->resolveModuleCode($bug->module);
                $platformCode = $this->resolvePlatformCode((string) $bug->platform, $format);
                $areaCode = $this->resolveAreaCode($bug->suspected_area, $format);
                $yymm = $this->formatPeriod($bug->discovered_date);

                $seqKey = $this->sequenceKey($moduleCode, $platformCode, $areaCode);
                $seqPeriod = (int) $yymm;
                $groupKey = "{$seqKey}|{$seqPeriod}";

                $number = null;
                if (! $resequence) {
                    $extracted = $this->extractSequenceNumber((string) $bug->bug_code, $yymm, $format['digits']);
                    if ($extracted !== null && $extracted > 0) {
                        $candidateCode = $this->format($initial, $moduleCode, $platformCode, $areaCode, $yymm, $extracted, $format);
                        if (empty($groupUsedNumbers[$groupKey][$extracted]) && ! isset($usedCodes[$candidateCode])) {
                            $number = $extracted;
                        }
                    }
                }

                if ($number === null) {
                    $candidate = ($groupNextCounter[$groupKey] ?? 0) + 1;
                    while (
                        ! empty($groupUsedNumbers[$groupKey][$candidate])
                        || isset($usedCodes[$this->format($initial, $moduleCode, $platformCode, $areaCode, $yymm, $candidate, $format)])
                    ) {
                        $candidate++;
                    }
                    $number = $candidate;
                }

                $groupNextCounter[$groupKey] = max($groupNextCounter[$groupKey] ?? 0, $number);
                $groupUsedNumbers[$groupKey][$number] = true;
                $groupMaxNumber[$groupKey] = [
                    'seq_key' => $seqKey,
                    'seq_period' => $seqPeriod,
                    'max' => max($groupMaxNumber[$groupKey]['max'] ?? 0, $number),
                ];

                $newCode = $this->format($initial, $moduleCode, $platformCode, $areaCode, $yymm, $number, $format);
                $usedCodes[$newCode] = true;

                DB::table('bug_reports')
                    ->where('id', $bug->id)
                    ->update([
                        'bug_code' => $newCode,
                        'reporter_initial' => $initial,
                    ]);
            }

            // Pass 3: keep soft-deleted codes if safe, otherwise assign collision-free DEL code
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

            // Pass 4: reset old BUG_* counters and sync exact max per {MOD}{PLAT}{AREA}{YYMM}
            DB::table('id_sequences')
                ->where('prefix', self::SEQUENCE_NAMESPACE)
                ->orWhere('prefix', 'like', self::SEQUENCE_NAMESPACE.'_%')
                ->update(['last_number' => 0, 'updated_at' => now()]);

            foreach ($groupMaxNumber as $meta) {
                $this->sequenceService->setLastNumber($meta['seq_key'], $meta['seq_period'], $meta['max']);
            }

            return $activeBugs->count();
        });
    }

    private function resolveInitialForBulkUpdate(BugReport $bug, string $defaultInitial, bool $applyInitialToAll): string
    {
        if ($applyInitialToAll) {
            return $this->sanitizeSegment($defaultInitial, 'A', 4);
        }

        $saved = $this->sanitizeSegment($bug->reporter_initial, '', 4);
        if ($saved !== '') {
            return $saved;
        }

        // Preserve leading initial if old code already matches pattern like Z-POSAPKBE26120001
        if (preg_match('/^([A-Z0-9]{1,4})-[A-Z0-9]{4,}\d{7,}$/', (string) $bug->bug_code, $matches)) {
            return $matches[1];
        }

        return $this->sanitizeSegment($defaultInitial, 'A', 4);
    }

    /**
     * Extract trailing sequence number cleanly from either:
     * - New compact format (A-HRWEBFE26120001 -> 1, avoiding treating 26120001 as sequence)
     * - Legacy hyphenated format (HR-WEB-2026-0009 -> 9, BUG-2026-0003 -> 3)
     */
    private function extractSequenceNumber(string $code, string $yymm, int $digits): ?int
    {
        if (preg_match('/^[A-Z0-9]{1,4}-[A-Z0-9]+'.$yymm.'(\d{3,6})$/', $code, $matches)) {
            return (int) $matches[1];
        }

        if (preg_match('/[-_](\d{1,6})$/', $code, $matches)) {
            return (int) $matches[1];
        }

        if (preg_match('/(\d{1,'.$digits.'})$/', $code, $matches)) {
            return (int) $matches[1];
        }

        return null;
    }
}
