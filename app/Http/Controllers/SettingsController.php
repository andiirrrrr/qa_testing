<?php

namespace App\Http\Controllers;

use App\Http\Requests\Settings\UpdatePasswordRequest;
use App\Http\Requests\Settings\UpdateProfileRequest;
use App\Models\BugReport;
use App\Services\BugCodeService;
use App\Services\SettingsService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class SettingsController extends Controller
{
    public function __construct(
        private readonly SettingsService $settingsService,
        private readonly BugCodeService $bugCodeService,
    ) {}

    public function index(Request $request): Response
    {
        $dbConnected = false;

        try {
            DB::connection()->getPdo();
            $dbConnected = true;
        } catch (Throwable) {
            $dbConnected = false;
        }

        $platformStats = [];
        foreach (['website', 'android', 'ios'] as $platform) {
            $sampleBug = BugReport::query()
                ->with(['module:id,name,code', 'application:id,name,code'])
                ->where('platform', $platform)
                ->orderBy('id')
                ->first(['id', 'bug_code', 'module_id', 'application_id', 'discovered_date']);

            $sampleEntity = $sampleBug
                ? $this->bugCodeService->resolveEntityCode($platform, $sampleBug->module, $sampleBug->application)
                : ($platform === 'website' ? 'HR' : 'HMV');

            $platformStats[$platform] = [
                'active_count' => BugReport::query()->where('platform', $platform)->count(),
                'sample_code' => $sampleBug?->bug_code,
                'sample_entity_code' => $sampleEntity,
                'sample_year' => $sampleBug?->discovered_date
                    ? (int) $sampleBug->discovered_date->format('Y')
                    : (int) now()->year,
            ];
        }

        return Inertia::render('Settings', [
            'preferences' => $this->settingsService->getPreferences($request->user()),
            'storageUsage' => $this->settingsService->getStorageUsage(),
            'bugCodePlatformStats' => $platformStats,
            'systemInfo' => [
                'database_name' => (string) config('database.connections.'.config('database.default').'.database'),
                'database_connected' => $dbConnected,
                'php_version' => PHP_VERSION,
                'laravel_version' => app()->version(),
            ],
        ]);
    }

    public function updateProfile(UpdateProfileRequest $request): RedirectResponse
    {
        $request->user()->update($request->validated());

        return back()->with('success', 'Profil berhasil diperbarui.');
    }

    public function updatePassword(UpdatePasswordRequest $request): RedirectResponse
    {
        $request->user()->update([
            'password' => Hash::make($request->validated('password')),
        ]);

        return back()->with('success', 'Kata sandi berhasil diperbarui.');
    }

    public function updatePreferences(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'default_report_header' => ['required', 'string', 'max:120'],
            'default_report_footer' => ['required', 'string', 'max:200'],
            'max_upload_size_mb' => ['required', 'integer', 'min:1', 'max:50'],
            'webp_quality' => ['required', 'integer', 'min:50', 'max:100'],
            'max_image_dimension' => ['required', 'integer', 'min:800', 'max:4096'],
        ], [
            'max_upload_size_mb.min' => 'Batas ukuran file minimal 1 MB.',
            'max_upload_size_mb.max' => 'Batas ukuran file maksimal 50 MB.',
            'webp_quality.min' => 'Kualitas WebP minimal 50.',
            'webp_quality.max' => 'Kualitas WebP maksimal 100.',
            'max_image_dimension.min' => 'Dimensi maksimal minimal 800 px.',
            'max_image_dimension.max' => 'Dimensi maksimal tidak boleh melebihi 4096 px.',
        ]);

        $existing = (array) ($request->user()->preferences ?? []);
        $request->user()->update([
            'preferences' => array_merge($existing, $validated),
        ]);

        return back()->with('success', 'Pengaturan upload & optimasi gambar berhasil disimpan.');
    }

    public function updateBugCodeFormat(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'platform' => ['required', 'string', 'in:website,android,ios'],
            'prefix' => ['required', 'string', 'max:12', 'regex:/^[A-Za-z0-9][A-Za-z0-9\-_]*$/'],
            'separator' => ['required', 'string', 'in:-,_'],
            'include_entity_code' => ['required', 'boolean'],
            'include_year' => ['required', 'boolean'],
            'digits' => ['required', 'integer', 'min:3', 'max:6'],
            'resequence' => ['sometimes', 'boolean'],
        ], [
            'platform.required' => 'Platform wajib dipilih.',
            'platform.in' => 'Platform tidak valid.',
            'prefix.required' => 'Prefix kode bug wajib diisi.',
            'prefix.max' => 'Prefix maksimal 12 karakter.',
            'prefix.regex' => 'Prefix hanya boleh diawali huruf/angka dan berisi huruf, angka, tanda hubung (-), atau garis bawah (_).',
            'separator.in' => 'Pemisah harus berupa tanda hubung (-) atau garis bawah (_).',
            'digits.min' => 'Jumlah digit minimal 3.',
            'digits.max' => 'Jumlah digit maksimal 6.',
        ]);

        $platform = (string) $validated['platform'];
        $platformLabels = ['website' => 'Website', 'android' => 'Android', 'ios' => 'iOS'];
        $platformLabel = $platformLabels[$platform] ?? $platform;

        $format = [
            'prefix' => strtoupper(trim($validated['prefix'])),
            'separator' => (string) $validated['separator'],
            'include_entity_code' => (bool) $validated['include_entity_code'],
            'include_year' => (bool) $validated['include_year'],
            'digits' => (int) $validated['digits'],
        ];
        $resequence = (bool) ($validated['resequence'] ?? false);

        $updatedCount = $this->bugCodeService->applyFormatToPlatform($platform, $format, $resequence);

        $existing = (array) ($request->user()->preferences ?? []);
        $formats = $this->settingsService->getBugCodeFormats($request->user());
        $formats[$platform] = $format;
        $existing['bug_code_formats'] = $formats;
        unset($existing['bug_code_format']);

        $request->user()->update([
            'preferences' => $existing,
        ]);

        $message = $updatedCount > 0
            ? "Format kode bug {$platformLabel} berhasil disimpan dan {$updatedCount} bug {$platformLabel} telah diperbarui."
            : "Format kode bug {$platformLabel} berhasil disimpan untuk bug {$platformLabel} baru berikutnya.";

        return back()->with('success', $message);
    }
}
