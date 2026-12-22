import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AppWindow, ArrowLeft, ExternalLink, Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { AppShell } from '@/layouts/AppShell';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ApplicationFormModal } from '@/features/applications/ApplicationFormModal';
import { ModuleFormModal } from '@/features/modules/ModuleFormModal';
import { formatDateTime } from '@/utils/format';
import type { ApplicationItem, ModuleItem, ModuleOption } from '@/types';

interface ModuleShowProps {
    module: ModuleItem;
    moduleOptions: ModuleOption[];
}

export default function ModuleShow({ module, moduleOptions }: ModuleShowProps) {
    const [editModOpen, setEditModOpen] = useState(false);
    const [deleteModOpen, setDeleteModOpen] = useState(false);
    const [deleteModLoading, setDeleteModLoading] = useState(false);

    const [appModalOpen, setAppModalOpen] = useState(false);
    const [editingApp, setEditingApp] = useState<ApplicationItem | null>(null);
    const [deletingApp, setDeletingApp] = useState<ApplicationItem | null>(null);
    const [deleteAppLoading, setDeleteAppLoading] = useState(false);

    const applications = module.applications ?? [];

    function confirmDeleteMod() {
        setDeleteModLoading(true);
        router.delete(`/modules/${module.id}`, {
            onFinish: () => {
                setDeleteModLoading(false);
                setDeleteModOpen(false);
            },
        });
    }

    function openCreateApp() {
        setEditingApp(null);
        setAppModalOpen(true);
    }

    function openEditApp(app: ApplicationItem) {
        setEditingApp(app);
        setAppModalOpen(true);
    }

    function confirmDeleteApp() {
        if (!deletingApp) return;
        setDeleteAppLoading(true);
        router.delete(`/applications/${deletingApp.id}`, {
            preserveScroll: true,
            onFinish: () => {
                setDeleteAppLoading(false);
                setDeletingApp(null);
            },
        });
    }

    return (
        <AppShell title={module.name}>
            <Head title={module.name} />

            <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link
                        href="/modules"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-slate-900"
                    >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        <span>Kembali ke Modules</span>
                    </Link>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setEditModOpen(true)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                        >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setDeleteModOpen(true)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50"
                        >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Hapus</span>
                        </button>
                    </div>
                </div>

                {/* Module Info Card */}
                <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="text-lg font-semibold text-slate-900">{module.name}</h2>
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-600">
                            {module.code || `#${module.id}`}
                        </span>
                    </div>

                    <p className="mt-2 text-sm text-slate-600">
                        {module.description || 'Belum ada deskripsi untuk modul ini.'}
                    </p>

                    <dl className="mt-5 grid gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-3">
                        <div>
                            <dt className="text-xs font-medium text-slate-500">Total Aplikasi</dt>
                            <dd className="mt-0.5 tabular-nums font-medium text-slate-900">
                                {applications.length} aplikasi
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs font-medium text-slate-500">Dibuat</dt>
                            <dd className="mt-0.5 text-slate-700">
                                {formatDateTime(module.created_at)}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs font-medium text-slate-500">Diperbarui</dt>
                            <dd className="mt-0.5 text-slate-700">
                                {formatDateTime(module.updated_at)}
                            </dd>
                        </div>
                    </dl>

                    {module.notes && (
                        <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                            <p className="text-xs font-medium text-slate-500">Catatan</p>
                            <p className="mt-1 whitespace-pre-line text-sm text-slate-700">
                                {module.notes}
                            </p>
                        </div>
                    )}
                </section>

                {/* Applications under this Module */}
                <section className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h3 className="text-base font-semibold text-slate-900">
                                Aplikasi dalam Modul {module.name} ({applications.length})
                            </h3>
                            <p className="text-xs text-slate-500">
                                Daftar aplikasi yang digunakan pada modul ini.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={openCreateApp}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white transition hover:bg-slate-800"
                        >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                            <span>Tambah Aplikasi</span>
                        </button>
                    </div>

                    {applications.length === 0 ? (
                        <EmptyState
                            icon={AppWindow}
                            title="Belum ada aplikasi pada modul ini"
                            description="Tambahkan aplikasi (contoh: Risiiv atau Cash) yang terkait dengan modul ini."
                            action={
                                <button
                                    type="button"
                                    onClick={openCreateApp}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
                                >
                                    <Plus className="h-4 w-4" aria-hidden="true" />
                                    <span>Tambah Aplikasi Pertama</span>
                                </button>
                            }
                        />
                    ) : (
                        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                            <div className="overflow-x-auto">
                                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                                    <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
                                        <tr>
                                            <th className="px-4 py-3 sm:px-5">Aplikasi</th>
                                            <th className="px-4 py-3">Session</th>
                                            <th className="px-4 py-3">Bug</th>
                                            <th className="px-4 py-3 text-right sm:px-5">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {applications.map((app) => (
                                            <tr key={app.id} className="hover:bg-slate-50/70">
                                                <td className="px-4 py-3 sm:px-5">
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
                                                            <ExternalLink className="h-3 w-3 shrink-0" />
                                                        </a>
                                                    )}
                                                </td>
                                                <td className="whitespace-nowrap px-4 py-3 tabular-nums text-xs text-slate-600">
                                                    {app.test_sessions_count ?? 0} sesi
                                                </td>
                                                <td className="whitespace-nowrap px-4 py-3 tabular-nums text-xs text-slate-600">
                                                    {app.bug_reports_count ?? 0} bug
                                                </td>
                                                <td className="whitespace-nowrap px-4 py-3 text-right sm:px-5">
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
                                                            onClick={() => openEditApp(app)}
                                                            className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                                                            title="Edit"
                                                            aria-label={`Edit ${app.name}`}
                                                        >
                                                            <Pencil className="h-4 w-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setDeletingApp(app)}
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
                        </div>
                    )}
                </section>
            </div>

            <ModuleFormModal
                open={editModOpen}
                moduleItem={module}
                onClose={() => setEditModOpen(false)}
            />

            <ApplicationFormModal
                open={appModalOpen}
                application={editingApp}
                modules={moduleOptions}
                defaultModuleId={module.id}
                lockModule
                onClose={() => setAppModalOpen(false)}
            />

            <ConfirmDialog
                open={deleteModOpen}
                title="Hapus modul?"
                description={
                    applications.length > 0
                        ? `Modul ini masih memiliki ${applications.length} aplikasi aktif. Hapus semua aplikasi terkait terlebih dahulu sebelum menghapus modul.`
                        : `Modul "${module.name}" akan dihapus dari daftar aktif.`
                }
                confirmLabel="Ya, Hapus"
                cancelLabel="Batal"
                variant="danger"
                loading={deleteModLoading}
                onConfirm={confirmDeleteMod}
                onCancel={() => setDeleteModOpen(false)}
            />

            <ConfirmDialog
                open={deletingApp !== null}
                title="Hapus aplikasi?"
                description={`Aplikasi "${deletingApp?.name ?? ''}" akan dihapus dari modul ${module.name}.`}
                confirmLabel="Ya, Hapus"
                cancelLabel="Batal"
                variant="danger"
                loading={deleteAppLoading}
                onConfirm={confirmDeleteApp}
                onCancel={() => setDeletingApp(null)}
            />
        </AppShell>
    );
}
