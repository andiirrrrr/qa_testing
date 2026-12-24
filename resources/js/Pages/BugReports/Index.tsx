import { useEffect, useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    Bug,
    Copy,
    Eye,
    Pencil,
    Plus,
    Search,
    Trash2,
    X,
} from 'lucide-react';
import { AppShell } from '@/layouts/AppShell';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SessionOptions } from '@/components/ui/SessionOptions';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import {
    PLATFORM_LABELS,
    PRIORITY_LABELS,
    PRIORITY_STYLES,
    SEVERITY_LABELS,
    SEVERITY_STYLES,
    STATUS_LABELS,
    STATUS_STYLES,
    formatDate,
} from '@/utils/format';
import type {
    ApplicationOption,
    BugReportItem,
    ModuleOption,
    Paginated,
    TestSessionOption,
} from '@/types';

interface BugReportsIndexProps {
    bugReports: Paginated<BugReportItem>;
    applications: ApplicationOption[];
    modules: ModuleOption[];
    testSessions: TestSessionOption[];
    filters: {
        search: string;
        application_id: string;
        module_id: string;
        test_session_id: string;
        platform: string;
        environment: string;
        severity: string;
        priority: string;
        status: string;
        date_from: string;
        date_to: string;
        sort: string;
    };
}

export default function BugReportsIndex({
    bugReports,
    applications,
    modules,
    testSessions,
    filters,
}: BugReportsIndexProps) {
    const [search, setSearch] = useState(filters.search);
    const [applicationId, setApplicationId] = useState(filters.application_id);
    const [moduleId, setModuleId] = useState(filters.module_id);
    const [testSessionId, setTestSessionId] = useState(filters.test_session_id);
    const [platform, setPlatform] = useState(filters.platform);
    const [environment, setEnvironment] = useState(filters.environment);
    const [severity, setSeverity] = useState(filters.severity);
    const [priority, setPriority] = useState(filters.priority);
    const [status, setStatus] = useState(filters.status);
    const [dateFrom, setDateFrom] = useState(filters.date_from);
    const [dateTo, setDateTo] = useState(filters.date_to);
    const [sort, setSort] = useState(filters.sort || 'latest');

    const [deleting, setDeleting] = useState<BugReportItem | null>(null);
    const [deleteLoading, setDeleteLoading] = useState(false);

    const filteredApplications = useMemo(() => {
        if (!moduleId) return applications;
        return applications.filter((a) => String(a.module_id) === moduleId);
    }, [applications, moduleId]);

    const filteredSessions = useMemo(() => {
        if (applicationId) {
            return testSessions.filter((s) => String(s.application_id) === applicationId);
        }
        if (moduleId) {
            return testSessions.filter((s) => String(s.module_id) === moduleId);
        }
        return testSessions;
    }, [testSessions, moduleId, applicationId]);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            if (
                search === filters.search &&
                applicationId === filters.application_id &&
                moduleId === filters.module_id &&
                testSessionId === filters.test_session_id &&
                platform === filters.platform &&
                environment === filters.environment &&
                severity === filters.severity &&
                priority === filters.priority &&
                status === filters.status &&
                dateFrom === filters.date_from &&
                dateTo === filters.date_to &&
                sort === filters.sort
            ) {
                return;
            }
            router.get(
                '/bug-reports',
                {
                    search: search.trim() || undefined,
                    application_id: applicationId || undefined,
                    module_id: moduleId || undefined,
                    test_session_id: testSessionId || undefined,
                    platform: platform || undefined,
                    environment: environment || undefined,
                    severity: severity || undefined,
                    priority: priority || undefined,
                    status: status || undefined,
                    date_from: dateFrom || undefined,
                    date_to: dateTo || undefined,
                    sort: sort !== 'latest' ? sort : undefined,
                },
                {
                    preserveState: true,
                    preserveScroll: true,
                    replace: true,
                },
            );
        }, 250);
        return () => window.clearTimeout(timer);
    }, [
        search,
        applicationId,
        moduleId,
        testSessionId,
        platform,
        environment,
        severity,
        priority,
        status,
        dateFrom,
        dateTo,
        sort,
        filters,
    ]);

    function handleReset() {
        setSearch('');
        setApplicationId('');
        setModuleId('');
        setTestSessionId('');
        setPlatform('');
        setEnvironment('');
        setSeverity('');
        setPriority('');
        setStatus('');
        setDateFrom('');
        setDateTo('');
        setSort('latest');
        router.get('/bug-reports', {}, { preserveState: true, replace: true });
    }

    function confirmDelete() {
        if (!deleting) return;
        setDeleteLoading(true);
        router.delete(`/bug-reports/${deleting.id}`, {
            preserveScroll: true,
            onFinish: () => {
                setDeleteLoading(false);
                setDeleting(null);
            },
        });
    }

    function handleDuplicate(item: BugReportItem) {
        router.post(`/bug-reports/${item.id}/duplicate`);
    }

    const hasFilters =
        filters.search !== '' ||
        filters.application_id !== '' ||
        filters.module_id !== '' ||
        filters.test_session_id !== '' ||
        filters.platform !== '' ||
        filters.environment !== '' ||
        filters.severity !== '' ||
        filters.priority !== '' ||
        filters.status !== '' ||
        filters.date_from !== '' ||
        filters.date_to !== '';

    const canCreate = testSessions.length > 0 && modules.length > 0;

    return (
        <AppShell title="Bug Reports">
            <Head title="Bug Reports" />

            <div className="space-y-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-slate-500">
                        Dokumentasi bug terstruktur lengkap dengan langkah reproduksi, analisis
                        awal, dan informasi perangkat.
                    </p>
                    {canCreate ? (
                        <Link
                            href="/bug-reports/create"
                            className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
                        >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                            <span>Catat Bug</span>
                        </Link>
                    ) : (
                        <span
                            title="Tambahkan aplikasi, modul, dan test session terlebih dahulu"
                            className="inline-flex w-fit cursor-not-allowed items-center gap-1.5 rounded-lg bg-slate-300 px-3.5 py-2 text-sm font-medium text-white"
                        >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                            <span>Catat Bug</span>
                        </span>
                    )}
                </div>

                {/* Filters */}
                <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5">
                    <div className="flex flex-col gap-3 md:flex-row md:items-center">
                        <div className="relative flex-1">
                            <Search
                                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                                aria-hidden="true"
                            />
                            <input
                                type="text"
                                placeholder="Cari Bug ID, judul, deskripsi, aplikasi, modul, atau versi..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="block w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                            />
                        </div>

                        <select
                            value={sort}
                            onChange={(e) => setSort(e.target.value)}
                            aria-label="Urutkan bug"
                            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100 md:w-44"
                        >
                            <option value="latest">Terbaru</option>
                            <option value="oldest">Terlama</option>
                            <option value="bug_code">Bug ID</option>
                            <option value="severity">Severity tertinggi</option>
                            <option value="priority">Priority tertinggi</option>
                            <option value="title">Judul A–Z</option>
                        </select>
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                        <select
                            value={moduleId}
                            onChange={(e) => {
                                setModuleId(e.target.value);
                                setApplicationId('');
                                setTestSessionId('');
                            }}
                            aria-label="Filter modul"
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                        >
                            <option value="">Semua Modul</option>
                            {modules.map((m) => (
                                <option key={m.id} value={m.id}>
                                    {m.name}
                                </option>
                            ))}
                        </select>

                        <select
                            value={applicationId}
                            onChange={(e) => {
                                setApplicationId(e.target.value);
                                setTestSessionId('');
                            }}
                            aria-label="Filter aplikasi"
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                        >
                            <option value="">Semua Aplikasi</option>
                            {filteredApplications.map((a) => (
                                <option key={a.id} value={a.id}>
                                    {a.code ? `[${a.code}] ${a.name}` : a.name}
                                </option>
                            ))}
                        </select>

                        <select
                            value={testSessionId}
                            onChange={(e) => setTestSessionId(e.target.value)}
                            aria-label="Filter test session"
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                        >
                            <option value="">Semua Session</option>
                            <SessionOptions
                                sessions={filteredSessions}
                                modules={modules}
                                applications={applications}
                            />
                        </select>

                        <select
                            value={platform}
                            onChange={(e) => setPlatform(e.target.value)}
                            aria-label="Filter platform"
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                        >
                            <option value="">Semua Platform</option>
                            <option value="website">Website</option>
                            <option value="android">Android</option>
                            <option value="ios">iOS</option>
                        </select>

                        <select
                            value={environment}
                            onChange={(e) => setEnvironment(e.target.value)}
                            aria-label="Filter environment"
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                        >
                            <option value="">Semua Environment</option>
                            <option value="pre_production">Pre-production</option>
                            <option value="production">Production</option>
                        </select>

                        <select
                            value={severity}
                            onChange={(e) => setSeverity(e.target.value)}
                            aria-label="Filter severity"
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                        >
                            <option value="">Semua Severity</option>
                            <option value="critical">Critical</option>
                            <option value="high">High</option>
                            <option value="medium">Medium</option>
                            <option value="low">Low</option>
                        </select>

                        <select
                            value={priority}
                            onChange={(e) => setPriority(e.target.value)}
                            aria-label="Filter priority"
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                        >
                            <option value="">Semua Priority</option>
                            <option value="high">High</option>
                            <option value="medium">Medium</option>
                            <option value="low">Low</option>
                        </select>

                        <select
                            value={status}
                            onChange={(e) => setStatus(e.target.value)}
                            aria-label="Filter status"
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                        >
                            <option value="">Semua Status</option>
                            <option value="open">Open</option>
                            <option value="in_progress">In Progress</option>
                            <option value="fixed">Fixed</option>
                            <option value="retest">Retest</option>
                            <option value="closed">Closed</option>
                        </select>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                            <label htmlFor="bug-date-from">Dari</label>
                            <input
                                id="bug-date-from"
                                type="date"
                                value={dateFrom}
                                onChange={(e) => setDateFrom(e.target.value)}
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700"
                            />
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                            <label htmlFor="bug-date-to">Sampai</label>
                            <input
                                id="bug-date-to"
                                type="date"
                                value={dateTo}
                                onChange={(e) => setDateTo(e.target.value)}
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700"
                            />
                        </div>
                        {hasFilters && (
                            <button
                                type="button"
                                onClick={handleReset}
                                className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                            >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Reset Filter</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Content */}
                {!canCreate ? (
                    <EmptyState
                        icon={Bug}
                        title="Prasyarat belum lengkap"
                        description="Pastikan Anda sudah memiliki minimal satu Aplikasi, satu Modul, dan satu Test Session sebelum mencatat Bug Report."
                        action={
                            <div className="flex flex-wrap items-center justify-center gap-2">
                                <Link
                                    href="/modules"
                                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                                >
                                    Kelola Modul
                                </Link>
                                <Link
                                    href="/test-sessions"
                                    className="rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
                                >
                                    Kelola Test Sessions
                                </Link>
                            </div>
                        }
                    />
                ) : bugReports.data.length === 0 ? (
                    <EmptyState
                        icon={Bug}
                        title={
                            hasFilters
                                ? 'Tidak ada bug report yang cocok'
                                : 'Belum ada bug report tercatat'
                        }
                        description={
                            hasFilters
                                ? 'Coba ubah kata kunci pencarian atau reset filter.'
                                : 'Catat bug pertama Anda lengkap dengan langkah reproduksi dan hasil pengujian.'
                        }
                        action={
                            hasFilters ? (
                                <button
                                    type="button"
                                    onClick={handleReset}
                                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                                >
                                    Reset Filter
                                </button>
                            ) : (
                                <Link
                                    href="/bug-reports/create"
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
                                >
                                    <Plus className="h-4 w-4" aria-hidden="true" />
                                    <span>Catat Bug Pertama</span>
                                </Link>
                            )
                        }
                    />
                ) : (
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                                <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
                                    <tr>
                                        <th className="px-4 py-3 sm:px-5">Bug</th>
                                        <th className="px-4 py-3">Modul &amp; Konteks</th>
                                        <th className="px-4 py-3">Severity</th>
                                        <th className="px-4 py-3">Priority</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3">Tanggal</th>
                                        <th className="px-4 py-3 text-right sm:px-5">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {bugReports.data.map((bug) => (
                                        <tr key={bug.id} className="hover:bg-slate-50/70">
                                            <td className="px-4 py-3.5 sm:px-5">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                        {bug.bug_code}
                                                    </span>
                                                    {bug.is_context_overridden && (
                                                        <span
                                                            title="Konteks di-override dari Test Session"
                                                            className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700"
                                                        >
                                                            Override
                                                        </span>
                                                    )}
                                                </div>
                                                <Link
                                                    href={`/bug-reports/${bug.id}`}
                                                    className="mt-1 block max-w-md font-medium text-slate-900 hover:text-brand-600"
                                                >
                                                    {bug.title}
                                                </Link>
                                                <p className="mt-0.5 text-[11px] text-slate-500">
                                                    {bug.steps_count ?? 0} langkah ·{' '}
                                                    {bug.evidences_count ?? 0} evidence
                                                </p>
                                            </td>
                                            <td className="px-4 py-3.5 text-xs">
                                                <p className="font-medium text-slate-800">
                                                    {bug.module?.name ?? '-'}
                                                </p>
                                                <p className="mt-0.5 text-slate-500">
                                                    {bug.application?.name ??
                                                        (bug.platform === 'website'
                                                            ? 'Website'
                                                            : '-')}{' '}
                                                    · {PLATFORM_LABELS[bug.platform]}
                                                </p>
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5">
                                                <span
                                                    className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${SEVERITY_STYLES[bug.severity]}`}
                                                >
                                                    {SEVERITY_LABELS[bug.severity]}
                                                </span>
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5">
                                                <span
                                                    className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${PRIORITY_STYLES[bug.priority]}`}
                                                >
                                                    {PRIORITY_LABELS[bug.priority]}
                                                </span>
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5">
                                                <span
                                                    className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[bug.status]}`}
                                                >
                                                    {STATUS_LABELS[bug.status]}
                                                </span>
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-500">
                                                {formatDate(bug.discovered_date)}
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5 text-right sm:px-5">
                                                <div className="inline-flex items-center gap-1">
                                                    <Link
                                                        href={`/bug-reports/${bug.id}`}
                                                        className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                                                        title="Lihat Detail"
                                                        aria-label={`Lihat ${bug.bug_code}`}
                                                    >
                                                        <Eye className="h-4 w-4" />
                                                    </Link>
                                                    <Link
                                                        href={`/bug-reports/${bug.id}/edit`}
                                                        className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                                                        title="Edit"
                                                        aria-label={`Edit ${bug.bug_code}`}
                                                    >
                                                        <Pencil className="h-4 w-4" />
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDuplicate(bug)}
                                                        className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                                                        title="Duplikasi"
                                                        aria-label={`Duplikasi ${bug.bug_code}`}
                                                    >
                                                        <Copy className="h-4 w-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleting(bug)}
                                                        className="rounded-md p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                                                        title="Hapus"
                                                        aria-label={`Hapus ${bug.bug_code}`}
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <Pagination
                            from={bugReports.from}
                            to={bugReports.to}
                            total={bugReports.total}
                            links={bugReports.links}
                        />
                    </div>
                )}
            </div>

            <ConfirmDialog
                open={deleting !== null}
                title="Hapus bug report?"
                description={`Bug report "${deleting?.bug_code ?? ''} — ${deleting?.title ?? ''}" akan dihapus dari daftar aktif.`}
                confirmLabel="Ya, Hapus"
                cancelLabel="Batal"
                variant="danger"
                loading={deleteLoading}
                onConfirm={confirmDelete}
                onCancel={() => setDeleting(null)}
            />
        </AppShell>
    );
}
