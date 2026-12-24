<?php

namespace App\Http\Controllers;

use App\Http\Requests\BugReports\StoreBugReportRequest;
use App\Http\Requests\BugReports\UpdateBugReportRequest;
use App\Models\Application;
use App\Models\BugReport;
use App\Models\Module;
use App\Models\TestSession;
use App\Services\BugCodeService;
use App\Services\SettingsService;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class BugReportController extends Controller
{
    public function __construct(
        private readonly BugCodeService $bugCodeService,
        private readonly SettingsService $settingsService,
    ) {}

    public function index(Request $request): Response
    {
        $search = trim((string) $request->string('search'));
        $moduleId = $request->integer('module_id');
        $applicationId = $request->integer('application_id');
        $testSessionId = $request->integer('test_session_id');
        $platform = (string) $request->string('platform');
        $environment = (string) $request->string('environment');
        $severity = (string) $request->string('severity');
        $priority = (string) $request->string('priority');
        $status = (string) $request->string('status');
        $dateFrom = (string) $request->string('date_from');
        $dateTo = (string) $request->string('date_to');
        $sort = (string) $request->string('sort', 'latest');

        $query = BugReport::query()
            ->with([
                'module:id,name',
                'application:id,module_id,name,code',
                'testSession:id,module_id,application_id,session_code,name',
            ])
            ->withCount('steps')
            ->when($moduleId > 0, fn ($q) => $q->where('module_id', $moduleId))
            ->when($applicationId > 0, fn ($q) => $q->where('application_id', $applicationId))
            ->when($testSessionId > 0, fn ($q) => $q->where('test_session_id', $testSessionId))
            ->when(in_array($platform, BugReport::PLATFORMS, true), fn ($q) => $q->where('platform', $platform))
            ->when(in_array($environment, BugReport::ENVIRONMENTS, true), fn ($q) => $q->where('environment', $environment))
            ->when(in_array($severity, BugReport::SEVERITIES, true), fn ($q) => $q->where('severity', $severity))
            ->when(in_array($priority, BugReport::PRIORITIES, true), fn ($q) => $q->where('priority', $priority))
            ->when(in_array($status, BugReport::STATUSES, true), fn ($q) => $q->where('status', $status))
            ->when($dateFrom !== '', fn ($q) => $q->whereDate('discovered_date', '>=', $dateFrom))
            ->when($dateTo !== '', fn ($q) => $q->whereDate('discovered_date', '<=', $dateTo))
            ->when($search !== '', function ($q) use ($search): void {
                $like = '%'.$search.'%';
                $q->where(function ($sub) use ($like): void {
                    $sub->where('bug_code', 'like', $like)
                        ->orWhere('title', 'like', $like)
                        ->orWhere('description', 'like', $like)
                        ->orWhere('app_version', 'like', $like)
                        ->orWhere('build_number', 'like', $like)
                        ->orWhereHas('module', fn ($mod) => $mod->where('name', 'like', $like))
                        ->orWhereHas('application', fn ($app) => $app->where('name', 'like', $like));
                });
            });

        match ($sort) {
            'oldest' => $query->orderBy('discovered_date')->orderBy('id'),
            'bug_code' => $query->orderBy('bug_code'),
            'severity' => $query->orderByRaw("CASE severity WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END")->orderByDesc('id'),
            'priority' => $query->orderByRaw("CASE priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END")->orderByDesc('id'),
            'title' => $query->orderBy('title'),
            default => $query->orderByDesc('discovered_date')->orderByDesc('id'),
        };

        $bugReports = $query->paginate(15)->withQueryString();

        $evidenceCounts = [];
        if (Schema::hasTable('bug_evidences') && $bugReports->isNotEmpty()) {
            $evidenceCounts = DB::table('bug_evidences')
                ->whereIn('bug_report_id', $bugReports->pluck('id'))
                ->selectRaw('bug_report_id, count(*) as total')
                ->groupBy('bug_report_id')
                ->pluck('total', 'bug_report_id')
                ->all();
        }

        $bugReports->getCollection()->transform(function (BugReport $bug) use ($evidenceCounts): BugReport {
            $bug->setAttribute('evidences_count', (int) ($evidenceCounts[$bug->id] ?? 0));

            return $bug;
        });

        return Inertia::render('BugReports/Index', [
            'bugReports' => $bugReports,
            'modules' => Module::query()->orderBy('name')->get(['id', 'code', 'name']),
            'applications' => Application::query()->orderBy('name')->get(['id', 'module_id', 'name', 'code']),
            'testSessions' => TestSession::query()
                ->orderByDesc('testing_date')
                ->orderByDesc('id')
                ->get(['id', 'module_id', 'application_id', 'session_code', 'name', 'platform']),
            'filters' => [
                'search' => $search,
                'module_id' => $moduleId > 0 ? (string) $moduleId : '',
                'application_id' => $applicationId > 0 ? (string) $applicationId : '',
                'test_session_id' => $testSessionId > 0 ? (string) $testSessionId : '',
                'platform' => in_array($platform, BugReport::PLATFORMS, true) ? $platform : '',
                'environment' => in_array($environment, BugReport::ENVIRONMENTS, true) ? $environment : '',
                'severity' => in_array($severity, BugReport::SEVERITIES, true) ? $severity : '',
                'priority' => in_array($priority, BugReport::PRIORITIES, true) ? $priority : '',
                'status' => in_array($status, BugReport::STATUSES, true) ? $status : '',
                'date_from' => $dateFrom,
                'date_to' => $dateTo,
                'sort' => $sort,
            ],
        ]);
    }

    public function create(Request $request): Response
    {
        $sessionId = $request->integer('test_session_id');
        $defaultSession = $sessionId > 0 ? TestSession::find($sessionId) : null;

        return Inertia::render('BugReports/Create', [
            'modules' => Module::query()->orderBy('name')->get(['id', 'code', 'name']),
            'applications' => Application::query()->orderBy('name')->get(['id', 'module_id', 'name', 'code']),
            'testSessions' => $this->sessionOptions(),
            'defaultModuleId' => $defaultSession?->module_id,
            'defaultApplicationId' => $defaultSession?->application_id,
            'defaultTestSessionId' => $defaultSession?->id,
            'defaultBugCodeFormat' => $this->settingsService->getBugCodeFormat($request->user()),
        ]);
    }

    public function store(StoreBugReportRequest $request): RedirectResponse
    {
        $bug = DB::transaction(function () use ($request): BugReport {
            $validated = $request->validated();
            $steps = $validated['steps'] ?? [];
            unset($validated['steps']);

            $session = TestSession::findOrFail($validated['test_session_id']);
            $format = $this->settingsService->getBugCodeFormat($request->user());
            $initial = $this->bugCodeService->sanitizeSegment($validated['reporter_initial'] ?? null, $format['initial'], 4);

            $attributes = $this->resolveContextAttributes($validated, $session);
            $attributes['reporter_initial'] = $initial;
            $attributes['module_id'] = $session->module_id;
            $attributes['application_id'] = $session->application_id;
            $attributes['bug_code'] = $this->bugCodeService->nextCode(
                $request->user(),
                $initial,
                $session->module_id,
                (string) $attributes['platform'],
                (string) $attributes['suspected_area'],
                $attributes['discovered_date'],
            );

            $bug = BugReport::create($attributes);
            $this->syncSteps($bug, $steps);

            return $bug;
        });

        return redirect("/bug-reports/{$bug->id}")
            ->with('success', "Bug report {$bug->bug_code} berhasil dibuat.");
    }

    public function show(Request $request, BugReport $bugReport): Response
    {
        $bugReport->load([
            'module:id,name',
            'application:id,module_id,name,code',
            'testSession:id,module_id,application_id,session_code,name,testing_date,platform,environment,app_version,build_number,release_version,build_version',
            'steps',
            'evidences',
        ]);

        return Inertia::render('BugReports/Show', [
            'bugReport' => $bugReport,
            'uploadSettings' => $this->settingsService->getPreferences($request->user()),
        ]);
    }

    public function edit(Request $request, BugReport $bugReport): Response
    {
        $bugReport->load(['steps', 'testSession']);

        return Inertia::render('BugReports/Edit', [
            'bugReport' => $bugReport,
            'modules' => Module::query()->orderBy('name')->get(['id', 'code', 'name']),
            'applications' => Application::query()->orderBy('name')->get(['id', 'module_id', 'name', 'code']),
            'testSessions' => $this->sessionOptions(),
            'defaultBugCodeFormat' => $this->settingsService->getBugCodeFormat($request->user()),
        ]);
    }

    public function update(UpdateBugReportRequest $request, BugReport $bugReport): RedirectResponse
    {
        DB::transaction(function () use ($request, $bugReport): void {
            $validated = $request->validated();
            $steps = $validated['steps'] ?? [];
            unset($validated['steps']);

            $session = TestSession::findOrFail($validated['test_session_id']);
            $format = $this->settingsService->getBugCodeFormat($request->user());
            $initial = $this->bugCodeService->sanitizeSegment(
                $validated['reporter_initial'] ?? $bugReport->reporter_initial,
                $format['initial'],
                4
            );

            $attributes = $this->resolveContextAttributes($validated, $session);
            $attributes['reporter_initial'] = $initial;
            $attributes['module_id'] = $session->module_id;
            $attributes['application_id'] = $session->application_id;

            $matches = $this->bugCodeService->matchesSignature(
                (string) $bugReport->bug_code,
                $request->user(),
                $initial,
                $session->module_id,
                (string) $attributes['platform'],
                (string) $attributes['suspected_area'],
                $attributes['discovered_date'],
            );

            if (! $matches) {
                $attributes['bug_code'] = $this->bugCodeService->nextCode(
                    $request->user(),
                    $initial,
                    $session->module_id,
                    (string) $attributes['platform'],
                    (string) $attributes['suspected_area'],
                    $attributes['discovered_date'],
                );
            }

            $bugReport->update($attributes);
            $this->syncSteps($bugReport, $steps);
        });

        return redirect("/bug-reports/{$bugReport->id}")
            ->with('success', "Bug report {$bugReport->bug_code} berhasil diperbarui.");
    }

    public function duplicate(Request $request, BugReport $bugReport): RedirectResponse
    {
        $copy = DB::transaction(function () use ($request, $bugReport): BugReport {
            $bugReport->load('steps');
            $year = Carbon::parse($bugReport->discovered_date)->year;

            $data = $bugReport->only([
                'module_id',
                'application_id',
                'test_session_id',
                'discovered_date',
                'platform',
                'environment',
                'app_version',
                'build_number',
                'release_version',
                'build_version',
                'is_context_overridden',
                'description',
                'preconditions',
                'expected_result',
                'actual_result',
                'suspected_area',
                'suspected_cause',
                'severity',
                'priority',
                'device_name',
                'os_name',
                'os_version',
                'browser_name',
                'browser_version',
            ]);
            $format = $this->settingsService->getBugCodeFormat($request->user());
            $initial = $this->bugCodeService->sanitizeSegment($bugReport->reporter_initial, $format['initial'], 4);
            $data['reporter_initial'] = $initial;
            $data['bug_code'] = $this->bugCodeService->nextCode(
                $request->user(),
                $initial,
                $bugReport->module_id,
                (string) $bugReport->platform,
                $bugReport->suspected_area,
                $bugReport->discovered_date,
            );
            $data['title'] = mb_substr($bugReport->title.' (Copy)', 0, 200);
            $data['status'] = 'open';

            $copy = BugReport::create($data);

            $steps = $bugReport->steps
                ->map(fn ($step) => ['instruction' => $step->instruction])
                ->all();
            $this->syncSteps($copy, $steps);

            return $copy;
        });

        return redirect("/bug-reports/{$copy->id}/edit")
            ->with('success', "Bug report berhasil diduplikasi sebagai {$copy->bug_code}.");
    }

    public function destroy(BugReport $bugReport): RedirectResponse
    {
        $code = $bugReport->bug_code;
        $bugReport->delete();

        return redirect('/bug-reports')
            ->with('success', "Bug report {$code} berhasil dihapus.");
    }

    /**
     * @return Collection<int, TestSession>
     */
    private function sessionOptions()
    {
        return TestSession::query()
            ->with([
                'module:id,name',
                'application:id,module_id,name,code',
            ])
            ->orderByDesc('testing_date')
            ->orderByDesc('id')
            ->get([
                'id',
                'module_id',
                'application_id',
                'session_code',
                'name',
                'testing_date',
                'platform',
                'environment',
                'app_version',
                'build_number',
                'release_version',
                'build_version',
            ]);
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    private function resolveContextAttributes(array $validated, TestSession $session): array
    {
        $override = (bool) ($validated['is_context_overridden'] ?? false);

        if (! $override) {
            $validated['is_context_overridden'] = false;
            $validated['platform'] = $session->platform;
            $validated['environment'] = $session->environment;
            $validated['app_version'] = $session->app_version;
            $validated['build_number'] = $session->build_number;
            $validated['release_version'] = $session->release_version;
            $validated['build_version'] = $session->build_version;
        } else {
            $validated['is_context_overridden'] = true;
        }

        return $validated;
    }

    /**
     * @param  array<int, array{instruction: string}>  $steps
     */
    private function syncSteps(BugReport $bug, array $steps): void
    {
        $bug->steps()->delete();

        $rows = [];
        $order = 1;
        foreach ($steps as $step) {
            $instruction = trim($step['instruction']);
            if ($instruction === '') {
                continue;
            }
            $rows[] = [
                'step_number' => $order++,
                'instruction' => $instruction,
            ];
        }

        if ($rows !== []) {
            $bug->steps()->createMany($rows);
        }
    }
}
