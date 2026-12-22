import { useEffect, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { Eye, Layers, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { AppShell } from '@/layouts/AppShell';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { ModuleFormModal } from '@/features/modules/ModuleFormModal';
import { formatDate } from '@/utils/format';
import type { ModuleItem, Paginated } from '@/types';

interface ModulesIndexProps {
    modules: Paginated<ModuleItem>;
    filters: {
        search: string;
    };
}

export default function ModulesIndex({ modules, filters }: ModulesIndexProps) {
    const [search, setSearch] = useState(filters.search);
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<ModuleItem | null>(null);
    const [deleting, setDeleting] = useState<ModuleItem | null>(null);
    const [deleteLoading, setDeleteLoading] = useState(false);

    useEffect(() => {
        setSearch(filters.search);
    }, [filters.search]);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            if (search === filters.search) return;
            router.get(
                '/modules',
                {
                    search: search.trim() || undefined,
                },
                {
                    preserveState: true,
                    preserveScroll: true,
                    replace: true,
                },
            );
        }, 250);
        return () => window.clearTimeout(timer);
    }, [search, filters.search]);

    function handleResetFilters() {
        setSearch('');
        router.get('/modules', {}, { preserveState: true, replace: true });
    }

    function openCreate() {
        setEditing(null);
        setModalOpen(true);
    }

    function openEdit(item: ModuleItem) {
        setEditing(item);
        setModalOpen(true);
    }

    function confirmDelete() {
        if (!deleting) return;
        setDeleteLoading(true);
        router.delete(`/modules/${deleting.id}`, {
            preserveScroll: true,
            onFinish: () => {
                setDeleteLoading(false);
                setDeleting(null);
            },
        });
    }

    const hasFilters = filters.search !== '';

    return (
        <AppShell title="Modules">
            <Head title="Modules" />

            <div className="space-y-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-slate-500">
                        Kelola modul ERP utama (contoh: POS, Finance &amp; Accounting, Inventory)
                        sebagai induk dari aplikasi.
                    </p>
                    <button
                        type="button"
                        onClick={openCreate}
                        className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
                    >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>Tambah Modul</span>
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
                            placeholder="Cari nama modul, deskripsi, atau catatan..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="block w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                        />
                    </div>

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
                {modules.data.length === 0 ? (
                    <EmptyState
                        icon={Layers}
                        title={
                            hasFilters ? 'Tidak ada modul yang cocok' : 'Belum ada modul terdaftar'
                        }
                        description={
                            hasFilters
                                ? 'Coba ubah kata kunci pencarian.'
                                : 'Mulai dengan membuat modul seperti POS, Finance & Accounting, atau Inventory.'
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
                                    <span>Tambah Modul Pertama</span>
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
                                        <th className="px-4 py-3 sm:px-5">Modul</th>
                                        <th className="px-4 py-3">Aplikasi</th>
                                        <th className="px-4 py-3">Bug</th>
                                        <th className="px-4 py-3">Catatan</th>
                                        <th className="px-4 py-3">Diperbarui</th>
                                        <th className="px-4 py-3 text-right sm:px-5">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {modules.data.map((mod) => (
                                        <tr
                                            key={mod.id}
                                            className="transition hover:bg-slate-50/70"
                                        >
                                            <td className="px-4 py-3.5 sm:px-5">
                                                <div className="flex items-center gap-2">
                                                    <Link
                                                        href={`/modules/${mod.id}`}
                                                        className="font-medium text-slate-900 hover:text-brand-600"
                                                    >
                                                        {mod.name}
                                                    </Link>
                                                    {mod.code ? (
                                                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                                                            {mod.code}
                                                        </span>
                                                    ) : (
                                                        <span className="font-mono text-[11px] text-slate-400">
                                                            #{mod.id}
                                                        </span>
                                                    )}
                                                </div>
                                                {mod.description && (
                                                    <p className="mt-0.5 line-clamp-1 max-w-md text-xs text-slate-500">
                                                        {mod.description}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-slate-700">
                                                <Link
                                                    href={`/applications?module_id=${mod.id}`}
                                                    className="font-medium hover:text-brand-600"
                                                >
                                                    {mod.applications_count ?? 0} aplikasi
                                                </Link>
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-xs text-slate-600">
                                                {mod.bug_reports_count ?? 0} bug
                                            </td>
                                            <td className="px-4 py-3.5 text-xs text-slate-500">
                                                <span className="line-clamp-1 max-w-xs">
                                                    {mod.notes || '-'}
                                                </span>
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-500">
                                                {formatDate(mod.updated_at)}
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5 text-right sm:px-5">
                                                <div className="inline-flex items-center gap-1">
                                                    <Link
                                                        href={`/modules/${mod.id}`}
                                                        className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                                                        title="Lihat Detail"
                                                        aria-label={`Lihat ${mod.name}`}
                                                    >
                                                        <Eye className="h-4 w-4" />
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(mod)}
                                                        className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                                                        title="Edit"
                                                        aria-label={`Edit ${mod.name}`}
                                                    >
                                                        <Pencil className="h-4 w-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleting(mod)}
                                                        className="rounded-md p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                                                        title="Hapus"
                                                        aria-label={`Hapus ${mod.name}`}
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
                            from={modules.from}
                            to={modules.to}
                            total={modules.total}
                            links={modules.links}
                        />
                    </div>
                )}
            </div>

            <ModuleFormModal
                open={modalOpen}
                moduleItem={editing}
                onClose={() => setModalOpen(false)}
            />

            <ConfirmDialog
                open={deleting !== null}
                title="Hapus modul?"
                description={
                    deleting && (deleting.applications_count ?? 0) > 0
                        ? `Modul "${deleting.name}" masih memiliki ${deleting.applications_count} aplikasi aktif. Penghapusan akan ditolak sampai aplikasi terkait dihapus terlebih dahulu.`
                        : `Modul "${deleting?.name ?? ''}" akan dihapus dari daftar aktif.`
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
