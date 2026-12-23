<?php

namespace App\Http\Controllers;

use App\Http\Requests\TestSessions\StoreTestSessionRequest;
use App\Http\Requests\TestSessions\UpdateTestSessionRequest;
use App\Models\Application;
use App\Models\Module;
use App\Models\TestSession;
use App\Services\BugContextSyncService;
use App\Services\SequenceService;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class TestSessionController extends Controller
{
    public function __construct(
        private readonly SequenceService $sequenceService,
        private readonly BugContextSyncService $bugContextSyncService,
    ) {}

    public function index(Request $request): Response
    {
        $search = trim((string) $request->string('search'));
        $moduleId = $request->integer('module_id');
        $applicationId = $request->integer('application_id');
        $platform = (string) $request->string('platform');
        $environment = (string) $request->string('environment');
        $dateFrom = (string) $request->string('date_from');
        $dateTo = (string) $request->string('date_to');

        $query = TestSession::query()
            ->with([
                'module:id,name',
                'application:id,module_id,name,code',
            ])
            ->when($moduleId > 0, fn ($q) => $q->where('module_id', $moduleId))
            ->when($applicationId > 0, fn ($q) => $q->where('application_id', $applicationId))
            ->when(in_array($platform, TestSession::PLATFORMS, true), fn ($q) => $q->where('platform', $platform))
            ->when(in_array($environment, TestSession::ENVIRONMENTS, true), fn ($q) => $q->where('environment', $environment))
            ->when($dateFrom !== '', fn ($q) => $q->whereDate('testing_date', '>=', $dateFrom))
            ->when($dateTo !== '', fn ($q) => $q->whereDate('testing_date', '<=', $dateTo))
            ->when($search !== '', function ($q) use ($search): void {
                $like = '%'.$search.'%';
                $q->where(function ($sub) use ($like): void {
                    $sub->where('session_code', 'like', $like)
                        ->orWhere('name', 'like', $like)
                        ->orWhere('app_version', 'like', $like)
                        ->orWhere('build_number', 'like', $like)
                        ->orWhere('release_version', 'like', $like)
                        ->orWhere('build_version', 'like', $like)
                        ->orWhere('notes', 'like', $like)
                        ->orWhereHas('module', fn ($m) => $m->where('name', 'like', $like))
                        ->orWhereHas('application', fn ($app) => $app->where('name', 'like', $like));
                });
            })
            ->orderByDesc('testing_date')
            ->orderByDesc('id');

        $sessions = $query->paginate(15)->withQueryString();

        $bugCounts = [];
        if (Schema::hasTable('bug_reports') && $sessions->isNotEmpty()) {
            $bugCounts = DB::table('bug_reports')
                ->whereNull('deleted_at')
                ->whereIn('test_session_id', $sessions->pluck('id'))
                ->selectRaw('test_session_id, count(*) as total')
                ->groupBy('test_session_id')
                ->pluck('total', 'test_session_id')
                ->all();
        }

        $sessions->getCollection()->transform(function (TestSession $session) use ($bugCounts): TestSession {
            $session->setAttribute('bugs_count', (int) ($bugCounts[$session->id] ?? 0));

            return $session;
        });

        return Inertia::render('TestSessions/Index', [
            'sessions' => $sessions,
            'modules' => Module::query()->orderBy('name')->get(['id', 'name']),
            'applications' => Application::query()
                ->orderBy('name')
                ->get(['id', 'module_id', 'name', 'code']),
            'filters' => [
                'search' => $search,
                'module_id' => $moduleId > 0 ? (string) $moduleId : '',
                'application_id' => $applicationId > 0 ? (string) $applicationId : '',
                'platform' => in_array($platform, TestSession::PLATFORMS, true) ? $platform : '',
                'environment' => in_array($environment, TestSession::ENVIRONMENTS, true) ? $environment : '',
                'date_from' => $dateFrom,
                'date_to' => $dateTo,
            ],
        ]);
    }

    public function show(TestSession $testSession): Response
    {
        $testSession->load([
            'module:id,name',
            'application:id,module_id,name,code,website_url',
        ]);

        $bugs = [];
        if (Schema::hasTable('bug_reports')) {
            $bugs = DB::table('bug_reports')
                ->leftJoin('modules', 'bug_reports.module_id', '=', 'modules.id')
                ->where('bug_reports.test_session_id', $testSession->id)
                ->whereNull('bug_reports.deleted_at')
                ->orderByDesc('bug_reports.id')
                ->get([
                    'bug_reports.id',
                    'bug_reports.bug_code',
                    'bug_reports.title',
                    'bug_reports.severity',
                    'bug_reports.priority',
                    'bug_reports.status',
                    'bug_reports.discovered_date',
                    'modules.name as module_name',
                ])
                ->all();
        }

        return Inertia::render('TestSessions/Show', [
            'session' => $testSession,
            'bugs' => $bugs,
            'modules' => Module::query()->orderBy('name')->get(['id', 'name']),
            'applications' => Application::query()
                ->orderBy('name')
                ->get(['id', 'module_id', 'name', 'code']),
        ]);
    }

    public function store(StoreTestSessionRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $year = Carbon::parse($validated['testing_date'])->year;
        $validated['session_code'] = $this->sequenceService->nextCode('SES', $year);

        TestSession::create($validated);

        return back()->with('success', "Test session {$validated['session_code']} berhasil ditambahkan.");
    }

    public function update(UpdateTestSessionRequest $request, TestSession $testSession): RedirectResponse
    {
        $updatedBugs = DB::transaction(function () use ($request, $testSession): int {
            $testSession->update($request->validated());

            return $this->bugContextSyncService->syncFromSession($testSession, $request->user());
        });

        return back()->with('success', $updatedBugs > 0
            ? "Test session berhasil diperbarui dan {$updatedBugs} bug terkait disesuaikan."
            : 'Test session berhasil diperbarui.');
    }

    public function destroy(TestSession $testSession): RedirectResponse
    {
        if (Schema::hasTable('bug_reports')) {
            $bugCount = DB::table('bug_reports')
                ->where('test_session_id', $testSession->id)
                ->whereNull('deleted_at')
                ->count();

            if ($bugCount > 0) {
                return back()->with(
                    'error',
                    "Test session tidak dapat dihapus karena masih memiliki {$bugCount} bug report aktif. Hapus bug terkait terlebih dahulu."
                );
            }
        }

        $testSession->delete();

        return redirect('/test-sessions')->with('success', 'Test session berhasil dihapus.');
    }
}
