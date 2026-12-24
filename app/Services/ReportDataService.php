<?php

namespace App\Services;

use App\Models\Application;
use App\Models\BugReport;
use App\Models\Module;
use App\Models\TestSession;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

class ReportDataService
{
    /**
     * Options for all Report Builder filter controls.
     *
     * @return array<string, mixed>
     */
    public function filterOptions(): array
    {
        $appVersions = BugReport::query()
            ->whereNotNull('app_version')
            ->where('app_version', '!=', '')
            ->distinct()
            ->orderBy('app_version')
            ->pluck('app_version')
            ->values()
            ->all();

        $buildNumbers = BugReport::query()
            ->whereNotNull('build_number')
            ->where('build_number', '!=', '')
            ->distinct()
            ->orderBy('build_number')
            ->pluck('build_number')
            ->values()
            ->all();

        return [
            'modules' => Module::query()->orderBy('name')->get(['id', 'code', 'name']),
            'applications' => Application::query()->orderBy('name')->get(['id', 'module_id', 'name', 'code']),
            'testSessions' => TestSession::query()
                ->orderByDesc('testing_date')
                ->orderByDesc('id')
                ->get(['id', 'module_id', 'application_id', 'session_code', 'name', 'testing_date', 'platform']),
            'appVersions' => $appVersions,
            'buildNumbers' => $buildNumbers,
        ];
    }

    /**
     * Build a reusable Eloquent query for all 12 Report Builder filters.
     *
     * @param  array<string, mixed>  $filters
     * @return Builder<BugReport>
     */
    public function queryBugs(array $filters): Builder
    {
        $applicationId = (int) ($filters['application_id'] ?? 0);
        $moduleIds = array_values(array_filter(array_map('intval', (array) ($filters['module_ids'] ?? []))));
        $testSessionId = (int) ($filters['test_session_id'] ?? 0);
        $platform = (string) ($filters['platform'] ?? '');
        $environment = (string) ($filters['environment'] ?? '');
        $appVersion = trim((string) ($filters['app_version'] ?? ''));
        $buildNumber = trim((string) ($filters['build_number'] ?? ''));
        $dateFrom = trim((string) ($filters['date_from'] ?? ''));
        $dateTo = trim((string) ($filters['date_to'] ?? ''));
        $severities = array_values(array_intersect((array) ($filters['severities'] ?? []), BugReport::SEVERITIES));
        $priorities = array_values(array_intersect((array) ($filters['priorities'] ?? []), BugReport::PRIORITIES));
        $statuses = array_values(array_intersect((array) ($filters['statuses'] ?? []), BugReport::STATUSES));
        $bugCode = trim((string) ($filters['bug_code'] ?? ''));

        return BugReport::query()
            ->when($applicationId > 0, fn ($q) => $q->where('application_id', $applicationId))
            ->when($moduleIds !== [], fn ($q) => $q->whereIn('module_id', $moduleIds))
            ->when($testSessionId > 0, fn ($q) => $q->where('test_session_id', $testSessionId))
            ->when(in_array($platform, BugReport::PLATFORMS, true), fn ($q) => $q->where('platform', $platform))
            ->when(in_array($environment, BugReport::ENVIRONMENTS, true), fn ($q) => $q->where('environment', $environment))
            ->when($appVersion !== '', fn ($q) => $q->where('app_version', $appVersion))
            ->when($buildNumber !== '', fn ($q) => $q->where('build_number', $buildNumber))
            ->when($dateFrom !== '', fn ($q) => $q->whereDate('discovered_date', '>=', $dateFrom))
            ->when($dateTo !== '', fn ($q) => $q->whereDate('discovered_date', '<=', $dateTo))
            ->when($severities !== [], fn ($q) => $q->whereIn('severity', $severities))
            ->when($priorities !== [], fn ($q) => $q->whereIn('priority', $priorities))
            ->when($statuses !== [], fn ($q) => $q->whereIn('status', $statuses))
            ->when($bugCode !== '', fn ($q) => $q->where('bug_code', 'like', '%'.$bugCode.'%'));
    }

    /**
     * Build the complete normalized payload shared by Preview (Phase 7)
     * and PDF / DOCX / XLSX Exporters (Phase 8).
     *
     * @param  array<string, mixed>  $config
     * @return array<string, mixed>
     */
    public function buildPayload(array $config): array
    {
        $filters = (array) ($config['filters'] ?? []);
        $selectionMode = (string) ($config['selection_mode'] ?? 'all');
        $selectedBugIds = array_values(array_filter(array_map('intval', (array) ($config['selected_bug_ids'] ?? []))));
        $moduleOrder = array_values(array_filter(array_map('intval', (array) ($config['module_order'] ?? []))));

        $query = $this->queryBugs($filters)
            ->with([
                'module:id,name',
                'application:id,module_id,name,code',
                'testSession:id,module_id,application_id,session_code,name,testing_date,platform,environment,app_version,build_number,release_version,build_version,start_time,end_time,notes',
                'testSession.module:id,name',
                'testSession.application:id,module_id,name,code',
                'steps',
                'evidences',
            ])
            ->orderBy('bug_code');

        if ($selectionMode === 'selected') {
            if ($selectedBugIds === []) {
                $bugs = collect();
            } else {
                $bugs = $query->whereIn('id', $selectedBugIds)->get();
            }
        } else {
            $bugs = $query->get();
        }

        // Order modules according to drag-and-drop module_order, then alphabetically for any remaining
        $moduleOrderIndex = array_flip($moduleOrder);
        /** @var Collection<int, array<string, mixed>> $modulesGrouped */
        $modulesGrouped = $bugs
            ->groupBy('module_id')
            ->map(function (Collection $moduleBugs, int|string $moduleId): array {
                /** @var BugReport $first */
                $first = $moduleBugs->first();

                return [
                    'module_id' => (int) $moduleId,
                    'module_name' => $first->module?->name ?? 'Tanpa Modul',
                    'application_name' => $moduleBugs
                        ->map(fn (BugReport $b) => $b->application?->name ?? ($b->platform === 'website' ? 'Website' : null))
                        ->filter()
                        ->unique()
                        ->implode(', ') ?: '-',
                    'bug_count' => $moduleBugs->count(),
                    'bugs' => $moduleBugs->values()->all(),
                ];
            })
            ->sort(function (array $a, array $b) use ($moduleOrderIndex): int {
                $posA = $moduleOrderIndex[$a['module_id']] ?? PHP_INT_MAX;
                $posB = $moduleOrderIndex[$b['module_id']] ?? PHP_INT_MAX;
                if ($posA !== $posB) {
                    return $posA <=> $posB;
                }

                return strcasecmp($a['module_name'], $b['module_name']);
            })
            ->values();

        // Flatten bugs in final module order
        $orderedBugs = $modulesGrouped->flatMap(fn (array $group) => $group['bugs'])->values();

        // Build summary counts
        $severityCounts = ['critical' => 0, 'high' => 0, 'medium' => 0, 'low' => 0];
        $priorityCounts = ['high' => 0, 'medium' => 0, 'low' => 0];
        $statusCounts = ['open' => 0, 'in_progress' => 0, 'fixed' => 0, 'retest' => 0, 'closed' => 0];
        $evidenceFlat = [];

        foreach ($orderedBugs as $bug) {
            if (isset($severityCounts[$bug->severity])) {
                $severityCounts[$bug->severity]++;
            }
            if (isset($priorityCounts[$bug->priority])) {
                $priorityCounts[$bug->priority]++;
            }
            if (isset($statusCounts[$bug->status])) {
                $statusCounts[$bug->status]++;
            }

            foreach ($bug->evidences as $ev) {
                $evidenceFlat[] = [
                    'id' => $ev->id,
                    'bug_report_id' => $bug->id,
                    'bug_code' => $bug->bug_code,
                    'bug_title' => $bug->title,
                    'image_number' => $ev->image_number,
                    'title' => $ev->title,
                    'caption' => $ev->caption,
                    'image_url' => $ev->image_url,
                    'width' => $ev->width,
                    'height' => $ev->height,
                    'stored_format' => $ev->stored_format,
                    'file_path' => $ev->file_path,
                ];
            }
        }

        $sessions = $orderedBugs
            ->pluck('testSession')
            ->filter()
            ->unique('id')
            ->sortBy('testing_date')
            ->values()
            ->all();

        $appNames = $orderedBugs
            ->map(fn (BugReport $b) => $b->application?->name ?? ($b->platform === 'website' ? 'Website' : null))
            ->filter()
            ->unique()
            ->values()
            ->all();

        $dates = $orderedBugs
            ->pluck('discovered_date')
            ->filter()
            ->map(fn ($d) => $d instanceof CarbonInterface ? $d->format('Y-m-d') : (string) $d)
            ->sort()
            ->values();

        return [
            'meta' => [
                'report_title' => trim((string) ($config['report_title'] ?? 'QA Bug Report')) ?: 'QA Bug Report',
                'report_description' => trim((string) ($config['report_description'] ?? '')),
                'report_type' => (string) ($config['report_type'] ?? 'individual'),
                'export_format' => (string) ($config['export_format'] ?? 'pdf'),
                'generated_at' => now()->toIso8601String(),
                'applications' => $appNames,
                'date_min' => $dates->first(),
                'date_max' => $dates->last(),
            ],
            'options' => [
                'include_summary' => (bool) ($config['include_summary'] ?? true),
                'include_testing_info' => (bool) ($config['include_testing_info'] ?? true),
                'include_bug_details' => (bool) ($config['include_bug_details'] ?? true),
                'include_reproduction_steps' => (bool) ($config['include_reproduction_steps'] ?? true),
                'include_initial_analysis' => (bool) ($config['include_initial_analysis'] ?? true),
                'include_device_info' => (bool) ($config['include_device_info'] ?? true),
                'include_evidence' => (bool) ($config['include_evidence'] ?? true),
                'orientation' => (string) ($config['orientation'] ?? 'portrait'),
                'page_break_per_module' => (bool) ($config['page_break_per_module'] ?? true),
                'page_break_per_bug' => (bool) ($config['page_break_per_bug'] ?? false),
                'evidence_layout' => (string) ($config['evidence_layout'] ?? 'two_per_row'),
                'header_text' => (string) ($config['header_text'] ?? ''),
                'footer_text' => (string) ($config['footer_text'] ?? ''),
                'show_page_number' => (bool) ($config['show_page_number'] ?? true),
            ],
            'summary' => [
                'total_bugs' => $orderedBugs->count(),
                'total_modules' => $modulesGrouped->count(),
                'total_sessions' => count($sessions),
                'total_evidences' => count($evidenceFlat),
                'by_severity' => $severityCounts,
                'by_priority' => $priorityCounts,
                'by_status' => $statusCounts,
                'by_module' => $modulesGrouped->map(fn (array $g) => [
                    'module_id' => $g['module_id'],
                    'module_name' => $g['module_name'],
                    'application_name' => $g['application_name'],
                    'bug_count' => $g['bug_count'],
                ])->all(),
            ],
            'testing_sessions' => $sessions,
            'modules_grouped' => $modulesGrouped->all(),
            'bugs' => $orderedBugs->all(),
            'evidences' => $evidenceFlat,
        ];
    }

    /**
     * Strip internal file_path before sending preview payload to browser.
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function sanitizeForPreview(array $payload): array
    {
        $payload['evidences'] = array_map(function (array $ev): array {
            unset($ev['file_path']);

            return $ev;
        }, $payload['evidences']);

        return $payload;
    }
}
