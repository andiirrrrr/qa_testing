<?php

namespace App\Http\Controllers;

use App\Http\Requests\Modules\StoreModuleRequest;
use App\Http\Requests\Modules\UpdateModuleRequest;
use App\Models\Module;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class ModuleController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->string('search'));

        $modules = Module::query()
            ->withCount(['applications', 'bugReports'])
            ->when($search !== '', function ($query) use ($search): void {
                $like = '%'.$search.'%';
                $query->where(function ($sub) use ($like): void {
                    $sub->where('name', 'like', $like)
                        ->orWhere('code', 'like', $like)
                        ->orWhere('description', 'like', $like)
                        ->orWhere('notes', 'like', $like);
                });
            })
            ->orderBy('name')
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('Modules/Index', [
            'modules' => $modules,
            'filters' => [
                'search' => $search,
            ],
        ]);
    }

    public function show(Module $module): Response
    {
        $module->load([
            'applications' => fn ($query) => $query
                ->withCount(['testSessions', 'bugReports'])
                ->orderBy('name'),
        ]);

        return Inertia::render('Modules/Show', [
            'module' => $module,
            'moduleOptions' => Module::query()->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function store(StoreModuleRequest $request): RedirectResponse
    {
        Module::create($request->validated());

        return back()->with('success', 'Modul berhasil ditambahkan.');
    }

    public function update(UpdateModuleRequest $request, Module $module): RedirectResponse
    {
        $module->update($request->validated());

        return back()->with('success', 'Modul berhasil diperbarui.');
    }

    public function destroy(Module $module): RedirectResponse
    {
        $appCount = $module->applications()->count();
        if ($appCount > 0) {
            return back()->with(
                'error',
                "Modul tidak dapat dihapus karena masih memiliki {$appCount} aplikasi aktif. Hapus aplikasi terkait terlebih dahulu."
            );
        }

        if (Schema::hasTable('test_sessions')) {
            $sessionCount = DB::table('test_sessions')
                ->where('module_id', $module->id)
                ->whereNull('deleted_at')
                ->count();

            if ($sessionCount > 0) {
                return back()->with(
                    'error',
                    "Modul tidak dapat dihapus karena masih memiliki {$sessionCount} test session aktif."
                );
            }
        }

        if (Schema::hasTable('bug_reports')) {
            $bugCount = DB::table('bug_reports')
                ->where('module_id', $module->id)
                ->whereNull('deleted_at')
                ->count();

            if ($bugCount > 0) {
                return back()->with(
                    'error',
                    "Modul tidak dapat dihapus karena masih memiliki {$bugCount} bug report aktif."
                );
            }
        }

        $module->delete();

        return redirect('/modules')->with('success', 'Modul berhasil dihapus.');
    }
}
