import { Head, Link, router } from '@inertiajs/react';
import { AppWindow, Bug, ClipboardList, FileText, Layers, RefreshCw } from 'lucide-react';
import { AppShell } from '@/layouts/AppShell';
import {
    SEVERITY_LABELS,
    SEVERITY_STYLES,
    STATUS_LABELS,
    formatDate,
    formatDateTime,
} from '@/utils/format';
import type { BugSeverity, BugStatus, DashboardSummary } from '@/types';

interface DashboardProps {
    summary: DashboardSummary;
}

export default function Dashboard({ summary }: DashboardProps) {
    const stats = [
        {
            label: 'Applications',
            value: summary.counts.applications,
            icon: AppWindow,
            href: '/applications',
        },
        { label: 'Modules', value: summary.counts.modules, icon: Layers, href: '/modules' },
        {
            label: 'Test Sessions',
            value: summary.counts.test_sessions,
            icon: ClipboardList,
            href: '/test-sessions',
        },
        {
            label: 'Bug Reports',
            value: summary.counts.bug_reports,
            icon: Bug,
            href: '/bug-reports',
        },
        {
            label: 'Generated Reports',
            value: summary.counts.reports,
            icon: FileText,
            href: '/report-history',
        },
    ];

    const severityRows: Array<{
        key: BugSeverity;
        label: string;
        barClass: string;
    }> = [
        { key: 'critical', label: 'Critical', barClass: 'bg-red-600' },
        { key: 'high', label: 'High', barClass: 'bg-orange-500' },
        { key: 'medium', label: 'Medium', barClass: 'bg-amber-500' },
        { key: 'low', label: 'Low', barClass: 'bg-slate-400' },
    ];

    const statusRows: Array<{ key: BugStatus; label: string; barClass: string }> = [
        { key: 'open', label: 'Open', barClass: 'bg-slate-700' },
        { key: 'in_progress', label: 'In Progress', barClass: 'bg-blue-600' },
        { key: 'fixed', label: 'Fixed', barClass: 'bg-emerald-600' },
        { key: 'retest', label: 'Retest', barClass: 'bg-violet-600' },
        { key: 'closed', label: 'Closed', barClass: 'bg-slate-300' },
    ];

    const totalBugs = summary.counts.bug_reports;

    return (
        <AppShell title="Dashboard">
            <Head title="Dashboard" />
            <div className="space-y-6">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <p className="text-sm text-slate-500">
                        Ringkasan dokumentasi QA langsung dari database{' '}
                        <span className="font-mono text-xs text-slate-700">
                            {summary.database_name}
                        </span>
                        .
                    </p>
                    <button
                        type="button"
                        onClick={() => router.reload({ only: ['summary'] })}
                        className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Muat Ulang</span>
                    </button>
                </div>

                {/* Stat Cards */}
                <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
                    {stats.map((stat) => {
                        const Icon = stat.icon;
                        return (
                            <Link
                                key={stat.label}
                                href={stat.href}
                                className="group rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300"
                            >
                                <div className="flex items-center justify-between text-slate-500">
                                    <span className="text-xs font-medium">{stat.label}</span>
                                    <Icon className="h-4 w-4 text-slate-400 group-hover:text-brand-600" />
                                </div>
                                <p className="tabular-nums mt-2 text-2xl font-semibold tracking-tight text-slate-900">
                                    {stat.value}
                                </p>
                            </Link>
                        );
                    })}
                </div>

                {/* Distributions */}
                <div className="grid gap-4 lg:grid-cols-3">
                    <section className="rounded-xl border border-slate-200 bg-white p-5">
                        <h2 className="text-sm font-semibold text-slate-900">
                            Bug Berdasarkan Severity
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-500">
                            Distribusi tingkat dampak dari seluruh bug.
                        </p>

                        <div className="mt-4 space-y-3">
                            {severityRows.map((row) => {
                                const count = summary.severity_breakdown[row.key] ?? 0;
                                const pct = totalBugs > 0 ? Math.round((count / totalBugs) * 100) : 0;
                                return (
                                    <div key={row.key}>
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="font-medium text-slate-700">
                                                {row.label}
                                            </span>
                                            <span className="tabular-nums text-slate-500">
                                                {count} ({pct}%)
                                            </span>
                                        </div>
                                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                                            <div
                                                className={`h-full rounded-full transition-all ${row.barClass}`}
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>

                    <section className="rounded-xl border border-slate-200 bg-white p-5">
                        <h2 className="text-sm font-semibold text-slate-900">
                            Bug Berdasarkan Status
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-500">
                            Catatan progres verifikasi pribadi Anda.
                        </p>

                        <div className="mt-4 space-y-3">
                            {statusRows.map((row) => {
                                const count = summary.status_breakdown[row.key] ?? 0;
                                const pct = totalBugs > 0 ? Math.round((count / totalBugs) * 100) : 0;
                                return (
                                    <div key={row.key}>
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="font-medium text-slate-700">
                                                {row.label}
                                            </span>
                                            <span className="tabular-nums text-slate-500">
                                                {count} ({pct}%)
                                            </span>
                                        </div>
                                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                                            <div
                                                className={`h-full rounded-full transition-all ${row.barClass}`}
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>

                    <section className="rounded-xl border border-slate-200 bg-white p-5">
                        <h2 className="text-sm font-semibold text-slate-900">
                            Bug Berdasarkan Aplikasi
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-500">
                            Jumlah bug aktif pada tiap aplikasi.
                        </p>

                        {summary.application_breakdown.length === 0 ? (
                            <p className="mt-4 text-xs text-slate-500">
                                Belum ada bug yang terhubung ke aplikasi.
                            </p>
                        ) : (
                            <div className="mt-4 space-y-3">
                                {summary.application_breakdown.map((app) => {
                                    const pct =
                                        totalBugs > 0 ? Math.round((app.total / totalBugs) * 100) : 0;
                                    return (
                                        <div key={app.id}>
                                            <div className="flex items-center justify-between gap-2 text-xs">
                                                <Link
                                                    href={`/applications/${app.id}`}
                                                    className="truncate font-medium text-slate-700 hover:text-brand-600"
                                                >
                                                    {app.name}
                                                </Link>
                                                <span className="shrink-0 tabular-nums text-slate-500">
                                                    {app.total} ({pct}%)
                                                </span>
                                            </div>
                                            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                                                <div
                                                    className="h-full rounded-full bg-slate-800 transition-all"
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                </div>

                {/* Recent Activity */}
                <div className="grid gap-4 lg:grid-cols-2">
                    <section className="rounded-xl border border-slate-200 bg-white p-5">
                        <div className="flex items-center justify-between">
                            <h2 className="text-sm font-semibold text-slate-900">
                                Bug Report Terbaru
                            </h2>
                            <Link
                                href="/bug-reports"
                                className="text-xs font-medium text-brand-600 hover:underline"
                            >
                                Lihat semua
                            </Link>
                        </div>

                        {summary.recent_bugs.length === 0 ? (
                            <p className="mt-4 text-xs text-slate-500">
                                Belum ada bug report yang dicatat.
                            </p>
                        ) : (
                            <ul className="mt-3 divide-y divide-slate-100 text-xs">
                                {summary.recent_bugs.map((bug) => {
                                    const sev = bug.severity as BugSeverity;
                                    const st = bug.status as BugStatus;
                                    return (
                                        <li key={bug.id} className="py-2.5">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="font-mono font-semibold text-slate-700">
                                                            {bug.bug_code}
                                                        </span>
                                                        <span
                                                            className={`rounded-full border px-1.5 py-0 text-[10px] font-medium ${SEVERITY_STYLES[sev] ?? ''}`}
                                                        >
                                                            {SEVERITY_LABELS[sev] ?? bug.severity}
                                                        </span>
                                                    </div>
                                                    <Link
                                                        href={`/bug-reports/${bug.id}`}
                                                        className="mt-0.5 block truncate font-medium text-slate-900 hover:text-brand-600"
                                                    >
                                                        {bug.title}
                                                    </Link>
                                                </div>
                                                <div className="shrink-0 text-right text-[11px] text-slate-500">
                                                    <p>{STATUS_LABELS[st] ?? bug.status}</p>
                                                    <p>{formatDate(bug.discovered_date)}</p>
                                                </div>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </section>

                    <section className="rounded-xl border border-slate-200 bg-white p-5">
                        <div className="flex items-center justify-between">
                            <h2 className="text-sm font-semibold text-slate-900">
                                Riwayat Laporan Terbaru
                            </h2>
                            <Link
                                href="/report-history"
                                className="text-xs font-medium text-brand-600 hover:underline"
                            >
                                Lihat semua
                            </Link>
                        </div>

                        {summary.recent_reports.length === 0 ? (
                            <p className="mt-4 text-xs text-slate-500">
                                Belum ada laporan yang diekspor.
                            </p>
                        ) : (
                            <ul className="mt-3 divide-y divide-slate-100 text-xs">
                                {summary.recent_reports.map((report) => (
                                    <li key={report.id} className="py-2.5">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="font-mono font-semibold text-slate-700">
                                                        {report.report_code}
                                                    </span>
                                                    <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0 font-mono text-[10px] font-semibold uppercase text-slate-600">
                                                        {report.export_format}
                                                    </span>
                                                </div>
                                                <Link
                                                    href={`/report-history/${report.id}`}
                                                    className="mt-0.5 block truncate font-medium text-slate-900 hover:text-brand-600"
                                                >
                                                    {report.report_name}
                                                </Link>
                                            </div>
                                            <span className="shrink-0 text-[11px] text-slate-500">
                                                {formatDateTime(report.generated_at)}
                                            </span>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </div>
            </div>
        </AppShell>
    );
}
