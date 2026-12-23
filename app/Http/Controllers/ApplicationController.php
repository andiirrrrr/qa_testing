<?php

namespace App\Http\Controllers;

use App\Http\Requests\Applications\StoreApplicationRequest;
use App\Http\Requests\Applications\UpdateApplicationRequest;
use App\Models\Application;
use App\Models\Module;
use App\Services\BugContextSyncService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class ApplicationController extends Controller
{
    public function __construct(
        private readonly BugContextSyncService $bugContextSyncService,
    ) {}

    public function index(Request $request): Response
    {
        $search = trim((string) $request->string('search'));
        $moduleId = $request->integer('module_id');

        $applications = Application::query()
            ->with('module:id,name')
            ->withCount(['testSessions', 'bugReports'])
            ->when($moduleId > 0, fn ($q) => $q->where('module_id', $moduleId))
            ->when($search !== '', function ($query) use ($search): void {
                $like = '%'.$search.'%';
                $query->where(function ($sub) use ($like): void {
                    $sub->where('name', 'like', $like)
                        ->orWhere('code', 'like', $like)
                        ->orWhere('description', 'like', $like)
                        ->orWhere('notes', 'like', $like)
                        ->orWhereHas('module', fn ($m) => $m->where('name', 'like', $like));
                });
            })
            ->orderBy('name')
            ->paginate(12)
            ->withQueryString();

        return Inertia::render('Applications/Index', [
            'applications' => $applications,
            'modules' => Module::query()->orderBy('name')->get(['id', 'name']),
            'filters' => [
                'search' => $search,
                'module_id' => $moduleId > 0 ? (string) $moduleId : '',
            ],
        ]);
    }

    public function show(Application $application): Response
    {
        $application->load([
            'module:id,name',
            'testSessions' => fn ($query) => $query
                ->withCount('bugReports')
                ->orderByDesc('testing_date')
                ->orderByDesc('id'),
        ]);

        return Inertia::render('Applications/Show', [
            'application' => $application,
            'moduleOptions' => Module::query()->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function store(StoreApplicationRequest $request): RedirectResponse
    {
        Application::create($request->validated());

        return back()->with('success', 'Aplikasi berhasil ditambahkan.');
    }

    public function update(UpdateApplicationRequest $request, Application $application): RedirectResponse
    {
        $updatedBugs = DB::transaction(function () use ($request, $application): int {
            $application->update($request->validated());

            return $application->wasChanged('module_id')
                ? $this->bugContextSyncService->syncFromApplication($application, $request->user())
                : 0;
        });

        return back()->with('success', $updatedBugs > 0
            ? "Aplikasi berhasil diperbarui dan {$updatedBugs} bug terkait disesuaikan."
            : 'Aplikasi berhasil diperbarui.');
    }

    public function destroy(Application $application): RedirectResponse
    {
        if (Schema::hasTable('test_sessions')) {
            $sessionCount = DB::table('test_sessions')
                ->where('application_id', $application->id)
                ->whereNull('deleted_at')
                ->count();
            if ($sessionCount > 0) {
                return back()->with(
                    'error',
                    "Aplikasi tidak dapat dihapus karena masih memiliki {$sessionCount} test session aktif. Hapus test session terkait terlebih dahulu."
                );
            }
        }

        if (Schema::hasTable('bug_reports')) {
            $bugCount = DB::table('bug_reports')
                ->where('application_id', $application->id)
                ->whereNull('deleted_at')
                ->count();
            if ($bugCount > 0) {
                return back()->with(
                    'error',
                    "Aplikasi tidak dapat dihapus karena masih memiliki {$bugCount} bug report aktif."
                );
            }
        }

        $application->delete();

        return redirect('/applications')->with('success', 'Aplikasi berhasil dihapus.');
    }
}
