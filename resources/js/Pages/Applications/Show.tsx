import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    ClipboardList,
    ExternalLink,
    Pencil,
    Trash2,
} from 'lucide-react';
import { AppShell } from '@/layouts/AppShell';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ApplicationFormModal } from '@/features/applications/ApplicationFormModal';
import {
    ENVIRONMENT_LABELS,
    PLATFORM_LABELS,
    formatDate,
    formatDateTime,
} from '@/utils/format';
import type { ApplicationItem, ModuleOption } from '@/types';

interface ApplicationShowProps {
    application: ApplicationItem;
    moduleOptions: ModuleOption[];
}

export default function ApplicationShow({
    application,
    moduleOptions,
}: ApplicationShowProps) {
    const [editAppOpen, setEditAppOpen] = useState(false);
    const [deleteAppOpen, setDeleteAppOpen] = useState(false);
    const [deleteAppLoading, setDeleteAppLoading] = useState(false);

    const sessions = application.test_sessions ?? [];

    function confirmDeleteApp() {
        setDeleteAppLoading(true);
        router.delete(`/applications/${application.id}`, {
            onFinish: () => {
                setDeleteAppLoading(false);
                setDeleteAppOpen(false);
            },
        });
    }

    return (
        <AppShell title={application.name}>
            <Head title={application.name} />

            <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link
                        href="/applications"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-slate-900"
                    >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        <span>Kembali ke Applications</span>
                    </Link>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setEditAppOpen(true)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                        >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setDeleteAppOpen(true)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50"
                        >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Hapus</span>
                        </button>
                    </div>
                </div>

                {/* App Info Card */}
                <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="text-lg font-semibold text-slate-900">{application.name}</h2>
                        {application.code && (
                            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-600">
                                {application.code}
                            </span>
                        )}
                    </div>

                    <p className="mt-2 text-sm text-slate-600">
                        {application.description || 'Belum ada deskripsi untuk aplikasi ini.'}
                    </p>

                    <dl className="mt-5 grid gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                            <dt className="text-xs font-medium text-slate-500">Modul</dt>
                            <dd className="mt-0.5 font-medium text-slate-900">
                                {application.module ? (
                                    <Link
                                        href={`/modules/${application.module.id}`}
                                        className="hover:text-brand-600"
                                    >
                                        {application.module.name}
                                    </Link>
                                ) : (
                                    '-'
                                )}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs font-medium text-slate-500">Website URL</dt>
                            <dd className="mt-0.5">
                                {application.website_url ? (
                                    <a
                                        href={application.website_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-brand-600 hover:underline"
                                    >
                                        <span className="max-w-[200px] truncate">
                                            {application.website_url}
                                        </span>
                                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                                    </a>
                                ) : (
                                    <span className="text-slate-400">-</span>
                                )}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs font-medium text-slate-500">Dibuat</dt>
                            <dd className="mt-0.5 text-slate-700">
                                {formatDateTime(application.created_at)}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs font-medium text-slate-500">Diperbarui</dt>
                            <dd className="mt-0.5 text-slate-700">
                                {formatDateTime(application.updated_at)}
                            </dd>
                        </div>
                    </dl>

                    {application.notes && (
                        <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                            <p className="text-xs font-medium text-slate-500">Catatan</p>
                            <p className="mt-1 whitespace-pre-line text-sm text-slate-700">
                                {application.notes}
                            </p>
                        </div>
                    )}
                </section>

                {/* Test Sessions under this Application */}
                <section className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h3 className="text-base font-semibold text-slate-900">
                                Test Sessions ({sessions.length})
                            </h3>
                            <p className="text-xs text-slate-500">
                                Riwayat sesi pengujian pada aplikasi ini.
                            </p>
                        </div>
                        <Link
                            href={`/test-sessions?module_id=${application.module_id}&application_id=${application.id}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                            <span>Kelola di Test Sessions</span>
                        </Link>
                    </div>

                    {sessions.length === 0 ? (
                        <EmptyState
                            icon={ClipboardList}
                            title="Belum ada test session pada aplikasi ini"
                            description="Buat test session melalui halaman Test Sessions untuk mulai mencatat bug."
                        />
                    ) : (
                        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                            <div className="overflow-x-auto">
                                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                                    <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
                                        <tr>
                                            <th className="px-4 py-3 sm:px-5">Session</th>
                                            <th className="px-4 py-3">Platform</th>
                                            <th className="px-4 py-3">Environment</th>
                                            <th className="px-4 py-3">Tanggal</th>
                                            <th className="px-4 py-3">Bug</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {sessions.map((s) => (
                                            <tr key={s.id} className="hover:bg-slate-50/70">
                                                <td className="px-4 py-3 sm:px-5">
                                                    <Link
                                                        href={`/test-sessions/${s.id}`}
                                                        className="font-medium text-slate-900 hover:text-brand-600"
                                                    >
                                                        {s.session_code} — {s.name}
                                                    </Link>
                                                </td>
                                                <td className="px-4 py-3 text-xs text-slate-700">
                                                    {PLATFORM_LABELS[s.platform]}
                                                </td>
                                                <td className="px-4 py-3 text-xs text-slate-700">
                                                    {ENVIRONMENT_LABELS[s.environment]}
                                                </td>
                                                <td className="px-4 py-3 text-xs text-slate-600">
                                                    {formatDate(s.testing_date)}
                                                </td>
                                                <td className="px-4 py-3 tabular-nums text-xs text-slate-700">
                                                    {s.bug_reports_count ?? 0} bug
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

            <ApplicationFormModal
                open={editAppOpen}
                application={application}
                modules={moduleOptions}
                onClose={() => setEditAppOpen(false)}
            />

            <ConfirmDialog
                open={deleteAppOpen}
                title="Hapus aplikasi?"
                description={
                    sessions.length > 0
                        ? `Aplikasi ini masih memiliki ${sessions.length} test session aktif. Hapus semua session terlebih dahulu sebelum menghapus aplikasi.`
                        : `Aplikasi "${application.name}" akan dihapus dari daftar aktif.`
                }
                confirmLabel="Ya, Hapus"
                cancelLabel="Batal"
                variant="danger"
                loading={deleteAppLoading}
                onConfirm={confirmDeleteApp}
                onCancel={() => setDeleteAppOpen(false)}
            />
        </AppShell>
    );
}
