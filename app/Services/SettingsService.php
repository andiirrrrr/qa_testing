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
     *     bug_code_formats: array<string, array{
     *         prefix: string,
     *         separator: string,
     *         include_entity_code: bool,
     *         include_year: bool,
     *         digits: int
     *     }>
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
            'bug_code_formats' => self::defaultBugCodeFormats(),
        ]);

        $prefs = array_merge($defaults, $user?->preferences ?? []);

        return [
            'default_report_header' => (string) $prefs['default_report_header'],
            'default_report_footer' => (string) $prefs['default_report_footer'],
            'max_upload_size_mb' => max(1, min(50, (int) $prefs['max_upload_size_mb'])),
            'webp_quality' => max(50, min(100, (int) $prefs['webp_quality'])),
            'max_image_dimension' => max(800, min(4096, (int) $prefs['max_image_dimension'])),
            'bug_code_formats' => $this->getBugCodeFormats($user),
        ];
    }

    /**
     * @return array<string, array{prefix: string, separator: string, include_entity_code: bool, include_year: bool, digits: int}>
     */
    public static function defaultBugCodeFormats(): array
    {
        return config('qa.defaults.bug_code_formats', [
            'website' => ['prefix' => 'WEB', 'separator' => '-', 'include_entity_code' => true, 'include_year' => true, 'digits' => 4],
            'android' => ['prefix' => 'AND', 'separator' => '-', 'include_entity_code' => true, 'include_year' => true, 'digits' => 4],
            'ios' => ['prefix' => 'IOS', 'separator' => '-', 'include_entity_code' => true, 'include_year' => true, 'digits' => 4],
        ]);
    }

    /**
     * @return array<string, array{prefix: string, separator: string, include_entity_code: bool, include_year: bool, digits: int}>
     */
    public function getBugCodeFormats(?User $user = null): array
    {
        $defaults = self::defaultBugCodeFormats();
        $saved = (array) ($user?->preferences['bug_code_formats'] ?? []);
        $legacy = (array) ($user?->preferences['bug_code_format'] ?? []);

        $result = [];
        foreach (['website', 'android', 'ios'] as $platform) {
            $raw = isset($saved[$platform]) && is_array($saved[$platform])
                ? array_merge($defaults[$platform], $saved[$platform])
                : (! empty($legacy) ? array_merge($defaults[$platform], $legacy) : $defaults[$platform]);

            $result[$platform] = $this->normalizeBugCodeFormat($raw, $defaults[$platform]['prefix']);
        }

        return $result;
    }

    /**
     * @return array{prefix: string, separator: string, include_entity_code: bool, include_year: bool, digits: int}
     */
    public function getBugCodeFormatForPlatform(?User $user, string $platform): array
    {
        $all = $this->getBugCodeFormats($user);

        return $all[$platform] ?? $all['website'];
    }

    /**
     * @param  array<string, mixed>  $raw
     * @return array{prefix: string, separator: string, include_entity_code: bool, include_year: bool, digits: int}
     */
    private function normalizeBugCodeFormat(array $raw, string $fallbackPrefix): array
    {
        $prefix = strtoupper(trim((string) ($raw['prefix'] ?? $fallbackPrefix)));
        if ($prefix === '' || ! preg_match('/^[A-Z0-9][A-Z0-9\-_]{0,11}$/', $prefix)) {
            $prefix = $fallbackPrefix;
        }

        $separator = in_array($raw['separator'] ?? '-', ['-', '_'], true) ? (string) $raw['separator'] : '-';
        $includeEntityCode = array_key_exists('include_entity_code', $raw) ? (bool) $raw['include_entity_code'] : true;
        $includeYear = (bool) ($raw['include_year'] ?? true);
        $digits = max(3, min(6, (int) ($raw['digits'] ?? 4)));

        return [
            'prefix' => $prefix,
            'separator' => $separator,
            'include_entity_code' => $includeEntityCode,
            'include_year' => $includeYear,
            'digits' => $digits,
        ];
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
