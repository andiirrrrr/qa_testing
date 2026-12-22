import { useEffect, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AppWindow, ExternalLink, Eye, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { AppShell } from '@/layouts/AppShell';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { ApplicationFormModal } from '@/features/applications/ApplicationFormModal';
import { formatDate } from '@/utils/format';
import type { ApplicationItem, ModuleOption, Paginated } from '@/types';

interface ApplicationsIndexProps {
    applications: Paginated<ApplicationItem>;
    modules: ModuleOption[];
    filters: {
        search: string;
        module_id: string;
    };
}

export default function ApplicationsIndex({
    applications,
    modules,
    filters,
}: ApplicationsIndexProps) {
    const [search, setSearch] = useState(filters.search);
    const [moduleId, setModuleId] = useState(filters.module_id);
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<ApplicationItem | null>(null);
    const [deleting, setDeleting] = useState<ApplicationItem | null>(null);
    const [deleteLoading, setDeleteLoading] = useState(false);

    useEffect(() => {
        setSearch(filters.search);
        setModuleId(filters.module_id);
    }, [filters.search, filters.module_id]);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            if (search === filters.search && moduleId === filters.module_id) {
                return;
            }
            router.get(
                '/applications',
                {
                    search: search.trim() || undefined,
                    module_id: moduleId || undefined,
                },
                {
                    preserveState: true,
                    preserveScroll: true,
                    replace: true,
                },
            );
        }, 250);
        return () => window.clearTimeout(timer);
    }, [search, moduleId, filters.search, filters.module_id]);

    function handleResetFilters() {
        setSearch('');
        setModuleId('');
        router.get('/applications', {}, { preserveState: true, replace: true });
    }

    function openCreate() {
        setEditing(null);
        setModalOpen(true);
    }

    function openEdit(item: ApplicationItem) {
        setEditing(item);
        setModalOpen(true);
    }

    function confirmDelete() {
        if (!deleting) return;
        setDeleteLoading(true);
        router.delete(`/applications/${deleting.id}`, {
            preserveScroll: true,
            onFinish: () => {
                setDeleteLoading(false);
                setDeleting(null);
            },
        });
    }

    const hasFilters = filters.search !== '' || filters.module_id !== '';
    const hasModules = modules.length > 0;

    return (
        <AppShell title="Applications">
            <Head title="Applications" />

            <div className="space-y-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-slate-500">
                        Kelola aplikasi yang terhubung ke masing-masing modul ERP (contoh: Risiiv
                        pada POS, Cash pada Finance &amp; Accounting).
                    </p>
                    <button
                        type="button"
                        disabled={!hasModules}
                        onClick={openCreate}
                        title={
                            hasModules
                                ? 'Tambah aplikasi baru'
                                : 'Tambahkan modul terlebih dahulu'
                        }
                        className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-50"
                    >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>Tambah Aplikasi</span>
                    </button>
                </div>

                {/* Filters */}
                <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center">
                    <div className="relative flex-1">
                        <Search
                            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                            aria-hidden="true"
                        />
                        <input
                            type="text"
                            placeholder="Cari nama aplikasi, kode, modul, atau deskripsi..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="block w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                        />
                    </div>

                    <select
                        value={moduleId}
                        onChange={(e) => setModuleId(e.target.value)}
                        aria-label="Filter modul"
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100 sm:w-52"
                    >
                        <option value="">Semua Modul</option>
                        {modules.map((mod) => (
                            <option key={mod.id} value={mod.id}>
                                {mod.name}
                            </option>
                        ))}
                    </select>

                    {hasFilters && (
                        <button
                            type="button"
                            onClick={handleResetFilters}
                            className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                        >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Reset</span>
                        </button>
                    )}
                </div>

                {/* Content */}
                {!hasModules ? (
                    <EmptyState
                        icon={AppWindow}
                        title="Belum ada modul tersedia"
                        description="Aplikasi wajib terhubung ke sebuah modul. Buat modul terlebih dahulu sebelum menambahkan aplikasi."
                        action={
                            <Link
                                href="/modules"
                                className="inline-flex items-center rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
                            >
                                Ke Halaman Modules
                            </Link>
                        }
                    />
                ) : applications.data.length === 0 ? (
                    <EmptyState
                        icon={AppWindow}
                        title={
                            hasFilters
                                ? 'Tidak ada aplikasi yang cocok'
                                : 'Belum ada aplikasi terdaftar'
                        }
                        description={
                            hasFilters
                                ? 'Coba ubah kata kunci pencarian atau reset filter modul.'
                                : 'Mulai dengan menambahkan aplikasi (contoh: Risiiv, Cash) di bawah modul terkait.'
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
                                    <span>Tambah Aplikasi Pertama</span>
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
                                        <th className="px-4 py-3 sm:px-5">Aplikasi</th>
                                        <th className="px-4 py-3">Modul</th>
                                        <th className="px-4 py-3">Session / Bug</th>
                                        <th className="px-4 py-3">Diperbarui</th>
                                        <th className="px-4 py-3 text-right sm:px-5">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {applications.data.map((app) => (
                                        <tr
                                            key={app.id}
                                            className="transition hover:bg-slate-50/70"
                                        >
                                            <td className="px-4 py-3.5 sm:px-5">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <Link
                                                        href={`/applications/${app.id}`}
                                                        className="font-medium text-slate-900 hover:text-brand-600"
                                                    >
                                                        {app.name}
                                                    </Link>
                                                    {app.code && (
                                                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                                                            {app.code}
                                                        </span>
                                                    )}
                                                </div>
                                                {app.description && (
                                                    <p className="mt-0.5 line-clamp-1 max-w-md text-xs text-slate-500">
                                                        {app.description}
                                                    </p>
                                                )}
                                                {app.website_url && (
                                                    <a
                                                        href={app.website_url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-brand-600"
                                                    >
                                                        <span className="max-w-xs truncate">
                                                            {app.website_url}
                                                        </span>
                                                        <ExternalLink
                                                            className="h-3 w-3 shrink-0"
                                                            aria-hidden="true"
                                                        />
                                                    </a>
                                                )}
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5">
                                                {app.module ? (
                                                    <Link
                                                        href={`/modules/${app.module.id}`}
                                                        className="font-medium text-slate-700 hover:text-brand-600"
                                                    >
                                                        {app.module.name}
                                                    </Link>
                                                ) : (
                                                    <span className="text-slate-400">-</span>
                                                )}
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5 text-xs tabular-nums text-slate-600">
                                                {app.test_sessions_count ?? 0} sesi ·{' '}
                                                {app.bug_reports_count ?? 0} bug
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-500">
                                                {formatDate(app.updated_at)}
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5 text-right sm:px-5">
                                                <div className="inline-flex items-center gap-1">
                                                    <Link
                                                        href={`/applications/${app.id}`}
                                                        className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                                                        title="Lihat Detail"
                                                        aria-label={`Lihat ${app.name}`}
                                                    >
                                                        <Eye className="h-4 w-4" />
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(app)}
                                                        className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                                                        title="Edit"
                                                        aria-label={`Edit ${app.name}`}
                                                    >
                                                        <Pencil className="h-4 w-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleting(app)}
                                                        className="rounded-md p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                                                        title="Hapus"
                                                        aria-label={`Hapus ${app.name}`}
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
                            from={applications.from}
                            to={applications.to}
                            total={applications.total}
                            links={applications.links}
                        />
                    </div>
                )}
            </div>

            <ApplicationFormModal
                open={modalOpen}
                application={editing}
                modules={modules}
                defaultModuleId={moduleId ? Number(moduleId) : undefined}
                onClose={() => setModalOpen(false)}
            />

            <ConfirmDialog
                open={deleting !== null}
                title="Hapus aplikasi?"
                description={
                    deleting && (deleting.test_sessions_count ?? 0) > 0
                        ? `Aplikasi "${deleting.name}" masih memiliki ${deleting.test_sessions_count} test session aktif. Penghapusan akan ditolak sampai session terkait dihapus terlebih dahulu.`
                        : `Aplikasi "${deleting?.name ?? ''}" akan dihapus dari daftar aktif.`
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
