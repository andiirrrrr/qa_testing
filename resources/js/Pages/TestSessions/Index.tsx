import { useEffect, useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { ClipboardList, Eye, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { AppShell } from '@/layouts/AppShell';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { TestSessionFormModal } from '@/features/test-sessions/TestSessionFormModal';
import {
    ENVIRONMENT_LABELS,
    ENVIRONMENT_STYLES,
    PLATFORM_LABELS,
    PLATFORM_STYLES,
    formatDate,
} from '@/utils/format';
import type { ApplicationOption, ModuleOption, Paginated, TestSessionItem } from '@/types';

interface TestSessionsIndexProps {
    sessions: Paginated<TestSessionItem>;
    modules: ModuleOption[];
    applications: ApplicationOption[];
    filters: {
        search: string;
        module_id: string;
        application_id: string;
        platform: string;
        environment: string;
        date_from: string;
        date_to: string;
    };
}

function versionLabel(session: TestSessionItem): string {
    const parts: string[] = [];
    if (session.app_version) parts.push(`v${session.app_version}`);
    if (session.release_version) parts.push(session.release_version);
    if (session.build_number) parts.push(`#${session.build_number}`);
    if (session.build_version) parts.push(`b.${session.build_version}`);
    return parts.length > 0 ? parts.join(' · ') : '-';
}

export default function TestSessionsIndex({
    sessions,
    modules,
    applications,
    filters,
}: TestSessionsIndexProps) {
    const [search, setSearch] = useState(filters.search);
    const [moduleId, setModuleId] = useState(filters.module_id);
    const [applicationId, setApplicationId] = useState(filters.application_id);
    const [platform, setPlatform] = useState(filters.platform);
    const [environment, setEnvironment] = useState(filters.environment);
    const [dateFrom, setDateFrom] = useState(filters.date_from);
    const [dateTo, setDateTo] = useState(filters.date_to);

    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<TestSessionItem | null>(null);
    const [deleting, setDeleting] = useState<TestSessionItem | null>(null);
    const [deleteLoading, setDeleteLoading] = useState(false);

    const filteredApps = useMemo(() => {
        if (!moduleId) return applications;
        return applications.filter((a) => String(a.module_id) === moduleId);
    }, [applications, moduleId]);

    useEffect(() => {
        setSearch(filters.search);
        setModuleId(filters.module_id);
        setApplicationId(filters.application_id);
        setPlatform(filters.platform);
        setEnvironment(filters.environment);
        setDateFrom(filters.date_from);
        setDateTo(filters.date_to);
    }, [filters]);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            if (
                search === filters.search &&
                moduleId === filters.module_id &&
                applicationId === filters.application_id &&
                platform === filters.platform &&
                environment === filters.environment &&
                dateFrom === filters.date_from &&
                dateTo === filters.date_to
            ) {
                return;
            }
            router.get(
                '/test-sessions',
                {
                    search: search.trim() || undefined,
                    module_id: moduleId || undefined,
                    application_id: applicationId || undefined,
                    platform: platform || undefined,
                    environment: environment || undefined,
                    date_from: dateFrom || undefined,
                    date_to: dateTo || undefined,
                },
                {
                    preserveState: true,
                    preserveScroll: true,
                    replace: true,
                },
            );
        }, 250);
        return () => window.clearTimeout(timer);
    }, [search, moduleId, applicationId, platform, environment, dateFrom, dateTo, filters]);

    function handleResetFilters() {
        setSearch('');
        setModuleId('');
        setApplicationId('');
        setPlatform('');
        setEnvironment('');
        setDateFrom('');
        setDateTo('');
        router.get('/test-sessions', {}, { preserveState: true, replace: true });
    }

    function openCreate() {
        setEditing(null);
        setModalOpen(true);
    }

    function openEdit(item: TestSessionItem) {
        setEditing(item);
        setModalOpen(true);
    }

    function confirmDelete() {
        if (!deleting) return;
        setDeleteLoading(true);
        router.delete(`/test-sessions/${deleting.id}`, {
            preserveScroll: true,
            onFinish: () => {
                setDeleteLoading(false);
                setDeleting(null);
            },
        });
    }

    const hasFilters =
        filters.search !== '' ||
        filters.module_id !== '' ||
        filters.application_id !== '' ||
        filters.platform !== '' ||
        filters.environment !== '' ||
        filters.date_from !== '' ||
        filters.date_to !== '';
    const hasApps = modules.length > 0;

    return (
        <AppShell title="Test Sessions">
            <Head title="Test Sessions" />

            <div className="space-y-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-slate-500">
                        Catat konteks sesi pengujian per modul &amp; aplikasi yang akan diwariskan
                        ke bug report.
                    </p>
                    <button
                        type="button"
                        disabled={!hasApps}
                        onClick={openCreate}
                        title={
                            hasApps
                                ? 'Buat test session baru'
                                : 'Tambahkan modul terlebih dahulu'
                        }
                        className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-50"
                    >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>Buat Session</span>
                    </button>
                </div>

                {/* Filters */}
                <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5">
                    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
                        <div className="relative md:col-span-2 lg:col-span-1">
                            <Search
                                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                                aria-hidden="true"
                            />
                            <input
                                type="text"
                                placeholder="Cari kode, nama, modul..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="block w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                            />
                        </div>

                        <select
                            value={moduleId}
                            onChange={(e) => {
                                setModuleId(e.target.value);
                                setApplicationId('');
                            }}
                            aria-label="Filter modul"
                            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
                        >
                            <option value="">Semua Modul</option>
                            {modules.map((mod) => (
                                <option key={mod.id} value={mod.id}>
                                    {mod.name}
                                </option>
                            ))}
                        </select>

                        <select
                            value={applicationId}
                            onChange={(e) => setApplicationId(e.target.value)}
                            aria-label="Filter aplikasi"
                            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
                        >
                            <option value="">Semua Aplikasi</option>
                            {filteredApps.map((app) => (
                                <option key={app.id} value={app.id}>
                                    {app.code ? `[${app.code}] ${app.name}` : app.name}
                                </option>
                            ))}
                        </select>

                        <select
                            value={platform}
                            onChange={(e) => setPlatform(e.target.value)}
                            aria-label="Filter platform"
                            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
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
                            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
                        >
                            <option value="">Semua Environment</option>
                            <option value="pre_production">Pre-production</option>
                            <option value="production">Production</option>
                        </select>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                            <label htmlFor="filter-date-from">Dari</label>
                            <input
                                id="filter-date-from"
                                type="date"
                                value={dateFrom}
                                onChange={(e) => setDateFrom(e.target.value)}
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                            />
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                            <label htmlFor="filter-date-to">Sampai</label>
                            <input
                                id="filter-date-to"
                                type="date"
                                value={dateTo}
                                onChange={(e) => setDateTo(e.target.value)}
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                            />
                        </div>
                        {hasFilters && (
                            <button
                                type="button"
                                onClick={handleResetFilters}
                                className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                            >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Reset Filter</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Content */}
                {!hasApps ? (
                    <EmptyState
                        icon={ClipboardList}
                        title="Modul atau aplikasi belum tersedia"
                        description="Test session wajib terhubung ke sebuah modul dan aplikasi. Tambahkan modul lalu aplikasi terlebih dahulu."
                        action={
                            <div className="flex items-center gap-2">
                                <Link
                                    href="/modules"
                                    className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                                >
                                    Modules
                                </Link>
                                <Link
                                    href="/applications"
                                    className="inline-flex items-center rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
                                >
                                    Applications
                                </Link>
                            </div>
                        }
                    />
                ) : sessions.data.length === 0 ? (
                    <EmptyState
                        icon={ClipboardList}
                        title={
                            hasFilters
                                ? 'Tidak ada test session yang cocok'
                                : 'Belum ada test session tercatat'
                        }
                        description={
                            hasFilters
                                ? 'Coba ubah kata kunci pencarian atau reset filter.'
                                : 'Buat sesi pengujian pertama untuk mulai mengelompokkan bug report.'
                        }
                        action={
                            hasFilters ? (
                                <button
                                    type="button"
                                    onClick={handleResetFilters}
                                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                                >
                                    Reset Filter
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={openCreate}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
                                >
                                    <Plus className="h-4 w-4" aria-hidden="true" />
                                    <span>Buat Session Pertama</span>
                                </button>
                            )
                        }
                    />
                ) : (
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                                <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
                                    <tr>
                                        <th className="px-4 py-3 sm:px-5">Session</th>
                                        <th className="px-4 py-3">Konteks</th>
                                        <th className="px-4 py-3">Versi / Build</th>
                                        <th className="px-4 py-3">Tanggal</th>
                                        <th className="px-4 py-3">Bug</th>
                                        <th className="px-4 py-3 text-right sm:px-5">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {sessions.data.map((session) => (
                                        <tr
                                            key={session.id}
                                            className="transition hover:bg-slate-50/70"
                                        >
                                            <td className="px-4 py-3.5 sm:px-5">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <Link
                                                        href={`/test-sessions/${session.id}`}
                                                        className="font-medium text-slate-900 hover:text-brand-600"
                                                    >
                                                        {session.name}
                                                    </Link>
                                                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                                                        {session.session_code}
                                                    </span>
                                                </div>
                                                <p className="mt-0.5 text-xs text-slate-500">
                                                    {session.module && (
                                                        <Link
                                                            href={`/modules/${session.module.id}`}
                                                            className="font-medium text-slate-700 hover:text-brand-600"
                                                        >
                                                            {session.module.name}
                                                        </Link>
                                                    )}
                                                    {session.module && session.application && ' → '}
                                                    {session.application ? (
                                                        <Link
                                                            href={`/applications/${session.application.id}`}
                                                            className="hover:text-brand-600"
                                                        >
                                                            {session.application.name}
                                                        </Link>
                                                    ) : (
                                                        session.platform === 'website' && (
                                                            <span className="text-slate-400">
                                                                {' '}
                                                                · Website
                                                            </span>
                                                        )
                                                    )}
                                                </p>
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span
                                                        className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${PLATFORM_STYLES[session.platform]}`}
                                                    >
                                                        {PLATFORM_LABELS[session.platform]}
                                                    </span>
                                                    <span
                                                        className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${ENVIRONMENT_STYLES[session.environment]}`}
                                                    >
                                                        {ENVIRONMENT_LABELS[session.environment]}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                                                {versionLabel(session)}
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-600">
                                                {formatDate(session.testing_date)}
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-xs font-medium text-slate-700">
                                                {session.bugs_count ?? 0} bug
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5 text-right sm:px-5">
                                                <div className="inline-flex items-center gap-1">
                                                    <Link
                                                        href={`/test-sessions/${session.id}`}
                                                        className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                                                        title="Lihat Detail"
                                                        aria-label={`Lihat ${session.name}`}
                                                    >
                                                        <Eye className="h-4 w-4" />
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(session)}
                                                        className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                                                        title="Edit"
                                                        aria-label={`Edit ${session.name}`}
                                                    >
                                                        <Pencil className="h-4 w-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleting(session)}
                                                        className="rounded-md p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                                                        title="Hapus"
                                                        aria-label={`Hapus ${session.name}`}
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
                            from={sessions.from}
                            to={sessions.to}
                            total={sessions.total}
                            links={sessions.links}
                        />
                    </div>
                )}
            </div>

            <TestSessionFormModal
                open={modalOpen}
                session={editing}
                modules={modules}
                applications={applications}
                defaultModuleId={moduleId ? Number(moduleId) : undefined}
                defaultApplicationId={applicationId ? Number(applicationId) : undefined}
                onClose={() => setModalOpen(false)}
            />

            <ConfirmDialog
                open={deleting !== null}
                title="Hapus test session?"
                description={
                    deleting && (deleting.bugs_count ?? 0) > 0
                        ? `Test session "${deleting.name}" masih memiliki ${deleting.bugs_count} bug report aktif. Penghapusan akan ditolak sampai bug terkait dihapus terlebih dahulu.`
                        : `Test session "${deleting?.session_code ?? ''} — ${deleting?.name ?? ''}" akan dihapus dari daftar aktif.`
                }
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
