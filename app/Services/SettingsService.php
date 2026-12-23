<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\Storage;

class SettingsService
{
    /**
     * @return array{
     *     default_report_header: string,
     *     default_report_footer: string,
     *     max_upload_size_mb: int,
     *     webp_quality: int,
     *     max_image_dimension: int,
     *     bug_code_format: array{
     *         initial: string,
     *         platform_codes: array<string, string>,
     *         area_codes: array<string, string>,
     *         digits: int
     *     }
     * }
     */
    public function getPreferences(?User $user): array
    {
        $defaults = config('qa.defaults', [
            'default_report_header' => 'QA Bug Report',
            'default_report_footer' => 'Confidential — Internal QA Documentation',
            'max_upload_size_mb' => 10,
            'webp_quality' => 88,
            'max_image_dimension' => 1920,
            'bug_code_format' => self::defaultBugCodeFormat(),
        ]);

        $prefs = array_merge($defaults, $user?->preferences ?? []);

        return [
            'default_report_header' => (string) $prefs['default_report_header'],
            'default_report_footer' => (string) $prefs['default_report_footer'],
            'max_upload_size_mb' => max(1, min(50, (int) $prefs['max_upload_size_mb'])),
            'webp_quality' => max(50, min(100, (int) $prefs['webp_quality'])),
            'max_image_dimension' => max(800, min(4096, (int) $prefs['max_image_dimension'])),
            'bug_code_format' => $this->getBugCodeFormat($user),
        ];
    }

    /**
     * @return array{
     *     initial: string,
     *     platform_codes: array<string, string>,
     *     area_codes: array<string, string>,
     *     digits: int
     * }
     */
    public static function defaultBugCodeFormat(): array
    {
        return [
            'initial' => (string) config('qa.defaults.bug_code_format.initial', 'A'),
            'platform_codes' => (array) config('qa.defaults.bug_code_format.platform_codes', [
                'website' => 'WEB',
                'ios' => 'APP',
                'android' => 'APK',
            ]),
            'area_codes' => (array) config('qa.defaults.bug_code_format.area_codes', [
                'frontend' => 'FE',
                'backend' => 'BE',
                'database' => 'DB',
                'api_integration' => 'API',
                'infrastructure' => 'INF',
                'unknown' => 'UNK',
            ]),
            'digits' => (int) config('qa.defaults.bug_code_format.digits', 4),
        ];
    }

    /**
     * @return array{
     *     initial: string,
     *     platform_codes: array<string, string>,
     *     area_codes: array<string, string>,
     *     digits: int
     * }
     */
    public function getBugCodeFormat(?User $user = null): array
    {
        $defaults = self::defaultBugCodeFormat();
        $saved = (array) ($user?->preferences['bug_code_format'] ?? []);

        $initial = $this->sanitizeSegment($saved['initial'] ?? $defaults['initial'], $defaults['initial'], 4);

        $platformCodes = [];
        $savedPlatforms = (array) ($saved['platform_codes'] ?? []);
        foreach ($defaults['platform_codes'] as $key => $fallback) {
            $platformCodes[$key] = $this->sanitizeSegment($savedPlatforms[$key] ?? $fallback, $fallback, 6);
        }

        $areaCodes = [];
        $savedAreas = (array) ($saved['area_codes'] ?? []);
        foreach ($defaults['area_codes'] as $key => $fallback) {
            $areaCodes[$key] = $this->sanitizeSegment($savedAreas[$key] ?? $fallback, $fallback, 6);
        }

        $digits = max(3, min(6, (int) ($saved['digits'] ?? $defaults['digits'])));

        return [
            'initial' => $initial,
            'platform_codes' => $platformCodes,
            'area_codes' => $areaCodes,
            'digits' => $digits,
        ];
    }

    private function sanitizeSegment(mixed $value, string $fallback, int $maxLength): string
    {
        $clean = strtoupper((string) preg_replace('/[^A-Za-z0-9]/', '', trim((string) $value)));
        if ($clean === '') {
            return $fallback;
        }

        return substr($clean, 0, $maxLength);
    }

    /**
     * Calculate private evidence & report snapshot storage usage safely
     * without exposing internal filesystem paths.
     *
     * @return array{file_count: int, total_bytes: int, disk_free_bytes: int|null}
     */
    public function getStorageUsage(): array
    {
        $disk = Storage::disk('local');
        $evidenceFiles = $disk->exists('evidences') ? $disk->allFiles('evidences') : [];
        $reportFiles = $disk->exists('reports') ? $disk->allFiles('reports') : [];
        $files = array_merge($evidenceFiles, $reportFiles);

        $totalBytes = 0;
        foreach ($files as $file) {
            $totalBytes += (int) $disk->size($file);
        }

        $root = $disk->path('');
        $freeBytes = @disk_free_space($root);

        return [
            'file_count' => count($files),
            'total_bytes' => $totalBytes,
            'disk_free_bytes' => $freeBytes === false ? null : (int) $freeBytes,
        ];
    }
}
