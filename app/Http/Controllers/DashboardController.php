<?php

namespace App\Http\Controllers;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * Render the QA dashboard with real database summary counts and breakdowns.
     */
    public function index(): Response
    {
        $countTable = fn (string $table, bool $softDeletes = true): int => Schema::hasTable($table)
            ? DB::table($table)
                ->when($softDeletes && Schema::hasColumn($table, 'deleted_at'), fn ($q) => $q->whereNull('deleted_at'))
                ->count()
            : 0;

        $severityBreakdown = [
            'critical' => 0,
            'high' => 0,
            'medium' => 0,
            'low' => 0,
        ];

        $statusBreakdown = [
            'open' => 0,
            'in_progress' => 0,
            'fixed' => 0,
            'retest' => 0,
            'closed' => 0,
        ];

        $applicationBreakdown = [];
        $recentBugs = [];

        if (Schema::hasTable('bug_reports')) {
            $severities = DB::table('bug_reports')
                ->whereNull('deleted_at')
                ->selectRaw('severity, count(*) as total')
                ->groupBy('severity')
                ->pluck('total', 'severity');

            foreach ($severityBreakdown as $key => $value) {
                $severityBreakdown[$key] = (int) ($severities[$key] ?? 0);
            }

            $statuses = DB::table('bug_reports')
                ->whereNull('deleted_at')
                ->selectRaw('status, count(*) as total')
                ->groupBy('status')
                ->pluck('total', 'status');

            foreach ($statusBreakdown as $key => $value) {
                $statusBreakdown[$key] = (int) ($statuses[$key] ?? 0);
            }

            if (Schema::hasTable('applications')) {
                $applicationBreakdown = DB::table('bug_reports')
                    ->leftJoin('applications', 'bug_reports.application_id', '=', 'applications.id')
                    ->whereNull('bug_reports.deleted_at')
                    ->where(function ($q): void {
                        $q->whereNull('bug_reports.application_id')
                            ->orWhereNull('applications.deleted_at');
                    })
                    ->selectRaw('COALESCE(applications.id, 0) as app_id, COALESCE(applications.name, \'Website\') as app_name, applications.code, count(bug_reports.id) as total')
                    ->groupBy('applications.id', 'applications.name', 'applications.code')
                    ->orderByDesc('total')
                    ->orderBy('app_name')
                    ->limit(8)
                    ->get()
                    ->map(fn ($row) => [
                        'id' => (int) $row->app_id,
                        'name' => (string) $row->app_name,
                        'code' => $row->code ? (string) $row->code : null,
                        'total' => (int) $row->total,
                    ])
                    ->all();
            }

            $recentBugs = DB::table('bug_reports')
                ->whereNull('deleted_at')
                ->orderByDesc('created_at')
                ->limit(5)
                ->get(['id', 'bug_code', 'title', 'severity', 'status', 'discovered_date'])
                ->all();
        }

        $recentReports = [];
        if (Schema::hasTable('qa_reports')) {
            $recentReports = DB::table('qa_reports')
                ->whereNull('deleted_at')
                ->orderByDesc('generated_at')
                ->limit(5)
                ->get(['id', 'report_code', 'report_name', 'export_format', 'generated_at'])
                ->all();
        }

        return Inertia::render('Dashboard', [
            'summary' => [
                'database_name' => (string) config('database.connections.'.config('database.default').'.database'),
                'counts' => [
                    'applications' => $countTable('applications'),
                    'modules' => $countTable('modules'),
                    'test_sessions' => $countTable('test_sessions'),
                    'bug_reports' => $countTable('bug_reports'),
                    'reports' => $countTable('qa_reports'),
                ],
                'severity_breakdown' => $severityBreakdown,
                'status_breakdown' => $statusBreakdown,
                'application_breakdown' => $applicationBreakdown,
                'recent_bugs' => $recentBugs,
                'recent_reports' => $recentReports,
            ],
        ]);
    }
}
