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

        $sampleBug = BugReport::query()
            ->with(['module:id,name,code'])
            ->orderBy('id')
            ->first(['id', 'bug_code', 'reporter_initial', 'module_id', 'platform', 'suspected_area', 'discovered_date']);

        $activeCount = BugReport::query()->count();
        $missingAreaCount = BugReport::query()->whereNull('suspected_area')->count();

        return Inertia::render('Settings', [
            'preferences' => $this->settingsService->getPreferences($request->user()),
            'storageUsage' => $this->settingsService->getStorageUsage(),
            'bugCodeStats' => [
                'active_count' => $activeCount,
                'missing_area_count' => $missingAreaCount,
                'sample_code' => $sampleBug?->bug_code,
                'sample_module_code' => $sampleBug
                    ? $this->bugCodeService->resolveModuleCode($sampleBug->module)
                    : 'POS',
                'sample_yymm' => $this->bugCodeService->formatPeriod($sampleBug?->discovered_date),
            ],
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
            'initial' => ['required', 'string', 'max:4', 'regex:/^[A-Za-z0-9]+$/'],
            'platform_codes' => ['required', 'array'],
            'platform_codes.website' => ['required', 'string', 'max:6', 'regex:/^[A-Za-z0-9]+$/'],
            'platform_codes.ios' => ['required', 'string', 'max:6', 'regex:/^[A-Za-z0-9]+$/'],
            'platform_codes.android' => ['required', 'string', 'max:6', 'regex:/^[A-Za-z0-9]+$/'],
            'area_codes' => ['required', 'array'],
            'area_codes.frontend' => ['required', 'string', 'max:6', 'regex:/^[A-Za-z0-9]+$/'],
            'area_codes.backend' => ['required', 'string', 'max:6', 'regex:/^[A-Za-z0-9]+$/'],
            'area_codes.database' => ['required', 'string', 'max:6', 'regex:/^[A-Za-z0-9]+$/'],
            'area_codes.api_integration' => ['required', 'string', 'max:6', 'regex:/^[A-Za-z0-9]+$/'],
            'area_codes.infrastructure' => ['required', 'string', 'max:6', 'regex:/^[A-Za-z0-9]+$/'],
            'area_codes.unknown' => ['required', 'string', 'max:6', 'regex:/^[A-Za-z0-9]+$/'],
            'digits' => ['required', 'integer', 'min:3', 'max:6'],
            'apply_initial_to_all' => ['sometimes', 'boolean'],
            'resequence' => ['sometimes', 'boolean'],
        ], [
            'initial.required' => 'Inisial wajib diisi.',
            'initial.max' => 'Inisial maksimal 4 karakter.',
            'initial.regex' => 'Inisial hanya boleh berisi huruf atau angka.',
            'digits.min' => 'Jumlah digit minimal 3.',
            'digits.max' => 'Jumlah digit maksimal 6.',
        ]);

        $upper = fn (string $v): string => strtoupper(trim($v));
        $format = [
            'initial' => $upper($validated['initial']),
            'platform_codes' => array_map($upper, $validated['platform_codes']),
            'area_codes' => array_map($upper, $validated['area_codes']),
            'digits' => (int) $validated['digits'],
        ];
        $applyInitialToAll = (bool) ($validated['apply_initial_to_all'] ?? true);
        $resequence = (bool) ($validated['resequence'] ?? false);

        $updatedCount = $this->bugCodeService->applyFormatToAll($format, $applyInitialToAll, $resequence);

        $existing = (array) ($request->user()->preferences ?? []);
        $existing['bug_code_format'] = $format;
        unset($existing['bug_code_formats']);

        $request->user()->update([
            'preferences' => $existing,
        ]);

        $message = $updatedCount > 0
            ? "Format kode bug berhasil disimpan dan {$updatedCount} bug aktif telah diperbarui."
            : 'Format kode bug berhasil disimpan untuk bug baru berikutnya.';

        return back()->with('success', $message);
    }
}
