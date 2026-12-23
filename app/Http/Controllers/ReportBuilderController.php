<?php

namespace App\Http\Controllers;

use App\Models\BugReport;
use App\Models\QaReport;
use App\Services\Exporters\ReportExportManager;
use App\Services\ReportDataService;
use App\Services\SequenceService;
use App\Services\SettingsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Throwable;

class ReportBuilderController extends Controller
{
    public function __construct(
        private readonly ReportDataService $reportDataService,
        private readonly SettingsService $settingsService,
        private readonly ReportExportManager $exportManager,
        private readonly SequenceService $sequenceService,
    ) {}

    public function index(Request $request): Response
    {
        $loadedConfig = null;
        $loadReportId = $request->integer('load_report');

        if ($loadReportId > 0) {
            $oldReport = QaReport::find($loadReportId);
            if ($oldReport) {
                $loadedConfig = [
                    'source_report_code' => $oldReport->report_code,
                    'source_report_name' => $oldReport->report_name,
                    'report_title' => $oldReport->report_name,
                    'report_description' => (string) ($oldReport->report_options['report_description'] ?? ''),
                    'report_type' => $oldReport->report_type,
                    'export_format' => $oldReport->export_format,
                    'filters' => $oldReport->filter_config ?? [],
                    'module_order' => array_map(
                        fn ($m) => (int) ($m['module_id'] ?? 0),
                        $oldReport->selected_modules ?? [],
                    ),
                    'selection_mode' => $oldReport->report_options['selection_mode'] ?? 'all',
                    'selected_bug_ids' => array_map(
                        fn ($b) => (int) ($b['id'] ?? 0),
                        $oldReport->selected_bug_ids ?? [],
                    ),
                    'options' => $oldReport->report_options ?? [],
                ];
            }
        }

        return Inertia::render('ReportBuilder/Index', [
            'filterOptions' => $this->reportDataService->filterOptions(),
            'defaults' => $this->settingsService->getPreferences($request->user()),
            'loadedConfig' => $loadedConfig,
        ]);
    }

    public function matchBugs(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'application_id' => ['nullable', 'integer'],
            'module_ids' => ['nullable', 'array'],
            'module_ids.*' => ['integer'],
            'test_session_id' => ['nullable', 'integer'],
            'platform' => ['nullable', 'string'],
            'environment' => ['nullable', 'string'],
            'app_version' => ['nullable', 'string', 'max:60'],
            'build_number' => ['nullable', 'string', 'max:60'],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date'],
            'severities' => ['nullable', 'array'],
            'severities.*' => ['string'],
            'priorities' => ['nullable', 'array'],
            'priorities.*' => ['string'],
            'statuses' => ['nullable', 'array'],
            'statuses.*' => ['string'],
            'bug_code' => ['nullable', 'string', 'max:60'],
        ]);

        $bugs = $this->reportDataService->queryBugs($filters)
            ->with([
                'module:id,name',
                'application:id,module_id,name,code',
                'testSession:id,module_id,application_id,session_code,name',
            ])
            ->withCount(['steps', 'evidences'])
            ->orderBy('bug_code')
            ->get()
            ->map(fn (BugReport $bug) => [
                'id' => $bug->id,
                'bug_code' => $bug->bug_code,
                'title' => $bug->title,
                'application_id' => $bug->application_id,
                'application_name' => $bug->application?->name
                    ?? ($bug->platform === 'website' ? 'Website' : '-'),
                'module_id' => $bug->module_id,
                'module_name' => $bug->module?->name ?? '-',
                'session_code' => $bug->testSession?->session_code ?? '-',
                'platform' => $bug->platform,
                'environment' => $bug->environment,
                'severity' => $bug->severity,
                'priority' => $bug->priority,
                'status' => $bug->status,
                'discovered_date' => $bug->discovered_date?->format('Y-m-d'),
                'steps_count' => $bug->steps_count,
                'evidences_count' => $bug->evidences_count,
            ]);

        return response()->json([
            'bugs' => $bugs->values(),
            'total' => $bugs->count(),
        ]);
    }

    public function preview(Request $request): JsonResponse
    {
        $config = $this->validateConfig($request);
        $payload = $this->reportDataService->buildPayload($config);

        return response()->json([
            'preview' => $this->reportDataService->sanitizeForPreview($payload),
        ]);
    }

    public function export(Request $request): BinaryFileResponse|JsonResponse
    {
        $config = $this->validateConfig($request);
        $payload = $this->reportDataService->buildPayload($config);

        if (($payload['summary']['total_bugs'] ?? 0) === 0) {
            return response()->json([
                'message' => 'Tidak ada bug yang cocok untuk diekspor.',
            ], 422);
        }

        $format = (string) $payload['meta']['export_format'];
        $year = (int) now()->year;
        $reportCode = $this->sequenceService->nextCode('RPT', $year);
        $downloadName = $this->exportManager->buildDownloadFilename(
            (string) $payload['meta']['report_title'],
            $format,
        );

        // Save immutable snapshot inside private storage (never deleted after download!)
        $relativePath = "reports/{$year}/{$reportCode}.{$format}";
        $disk = Storage::disk('local');
        $absolutePath = $disk->path($relativePath);

        $dir = dirname($absolutePath);
        if (! is_dir($dir)) {
            mkdir($dir, 0755, true);
        }

        try {
            $this->exportManager->exportToFile($payload, $absolutePath);
            $fileSize = is_file($absolutePath) ? (int) filesize($absolutePath) : 0;

            $selectedModules = array_map(
                fn (array $m) => [
                    'module_id' => $m['module_id'],
                    'module_name' => $m['module_name'],
                    'application_name' => $m['application_name'],
                    'bug_count' => $m['bug_count'],
                ],
                $payload['summary']['by_module'],
            );

            $selectedBugs = array_map(
                fn (BugReport $bug) => [
                    'id' => $bug->id,
                    'bug_code' => $bug->bug_code,
                    'title' => $bug->title,
                ],
                $payload['bugs'],
            );

            QaReport::create([
                'generated_by' => $request->user()->id,
                'report_code' => $reportCode,
                'report_name' => (string) $payload['meta']['report_title'],
                'report_type' => (string) $payload['meta']['report_type'],
                'export_format' => $format,
                'generated_at' => now(),
                'filter_config' => $config['filters'] ?? [],
                'selected_modules' => $selectedModules,
                'selected_bug_ids' => $selectedBugs,
                'report_options' => array_merge($payload['options'], [
                    'report_description' => $payload['meta']['report_description'],
                    'selection_mode' => $config['selection_mode'],
                ]),
                'snapshot_summary' => [
                    'total_bugs' => $payload['summary']['total_bugs'],
                    'total_modules' => $payload['summary']['total_modules'],
                    'total_sessions' => $payload['summary']['total_sessions'],
                    'total_evidences' => $payload['summary']['total_evidences'],
                    'applications' => $payload['meta']['applications'],
                    'date_min' => $payload['meta']['date_min'],
                    'date_max' => $payload['meta']['date_max'],
                    'by_severity' => $payload['summary']['by_severity'],
                    'by_priority' => $payload['summary']['by_priority'],
                    'by_status' => $payload['summary']['by_status'],
                    'bug_codes' => array_column($selectedBugs, 'bug_code'),
                ],
                'file_path' => $relativePath,
                'original_file_name' => $downloadName,
                'file_size' => $fileSize,
            ]);

            return response()->download($absolutePath, $downloadName, [
                'Content-Type' => $this->exportManager->mimeTypeFor($format),
                'X-Content-Type-Options' => 'nosniff',
                'X-Report-Code' => $reportCode,
            ]);
        } catch (Throwable $e) {
            if (is_file($absolutePath)) {
                @unlink($absolutePath);
            }
            report($e);

            return response()->json([
                'message' => 'Gagal membuat file laporan. Silakan periksa log atau coba lagi.',
            ], 500);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function validateConfig(Request $request): array
    {
        return $request->validate([
            'filters' => ['nullable', 'array'],
            'selection_mode' => ['required', 'in:all,selected'],
            'selected_bug_ids' => ['nullable', 'array'],
            'selected_bug_ids.*' => ['integer'],
            'module_order' => ['nullable', 'array'],
            'module_order.*' => ['integer'],

            'report_title' => ['nullable', 'string', 'max:200'],
            'report_description' => ['nullable', 'string', 'max:2000'],
            'report_type' => ['required', 'in:summary,individual'],
            'export_format' => ['required', 'in:pdf,docx,xlsx'],

            'include_summary' => ['boolean'],
            'include_testing_info' => ['boolean'],
            'include_bug_details' => ['boolean'],
            'include_reproduction_steps' => ['boolean'],
            'include_initial_analysis' => ['boolean'],
            'include_device_info' => ['boolean'],
            'include_evidence' => ['boolean'],

            'orientation' => ['required', 'in:portrait,landscape'],
            'page_break_per_module' => ['boolean'],
            'page_break_per_bug' => ['boolean'],
            'evidence_layout' => ['required', 'in:one_per_row,two_per_row'],
            'header_text' => ['nullable', 'string', 'max:150'],
            'footer_text' => ['nullable', 'string', 'max:200'],
            'show_page_number' => ['boolean'],
        ]);
    }
}
