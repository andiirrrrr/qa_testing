import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Bug, Pencil, Plus, Trash2 } from 'lucide-react';
import { AppShell } from '@/layouts/AppShell';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { TestSessionFormModal } from '@/features/test-sessions/TestSessionFormModal';
import {
    ENVIRONMENT_LABELS,
    ENVIRONMENT_STYLES,
    PLATFORM_LABELS,
    PLATFORM_STYLES,
    formatDate,
    formatTime,
} from '@/utils/format';
import type { ApplicationOption, ModuleOption, SessionBugRow, TestSessionItem } from '@/types';

interface TestSessionShowProps {
    session: TestSessionItem;
    bugs: SessionBugRow[];
    modules: ModuleOption[];
    applications: ApplicationOption[];
}

export default function TestSessionShow({
    session,
    bugs,
    modules,
    applications,
}: TestSessionShowProps) {
    const [editOpen, setEditOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deleteLoading, setDeleteLoading] = useState(false);

    function confirmDelete() {
        setDeleteLoading(true);
        router.delete(`/test-sessions/${session.id}`, {
            onFinish: () => {
                setDeleteLoading(false);
                setDeleteOpen(false);
            },
        });
    }

    return (
        <AppShell title={session.session_code}>
            <Head title={`${session.session_code} — ${session.name}`} />

            <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link
                        href="/test-sessions"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-slate-900"
                    >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        <span>Kembali ke Test Sessions</span>
                    </Link>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setEditOpen(true)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                        >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setDeleteOpen(true)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50"
                        >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Hapus</span>
                        </button>
                    </div>
                </div>

                {/* Session Detail Card */}
                <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                            {session.session_code}
                        </span>
                        <h2 className="text-lg font-semibold text-slate-900">{session.name}</h2>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${PLATFORM_STYLES[session.platform]}`}
                        >
                            {PLATFORM_LABELS[session.platform]}
                        </span>
                        <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${ENVIRONMENT_STYLES[session.environment]}`}
                        >
                            {ENVIRONMENT_LABELS[session.environment]}
                        </span>
                    </div>

                    <dl className="mt-5 grid gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                            <dt className="text-xs font-medium text-slate-500">
                                Modul → Aplikasi
                            </dt>
                            <dd className="mt-0.5 font-medium text-slate-900">
                                {session.module ? (
                                    <Link
                                        href={`/modules/${session.module.id}`}
                                        className="hover:text-brand-600"
                                    >
                                        {session.module.name}
                                    </Link>
                                ) : (
                                    '-'
                                )}
                                {session.application ? (
                                    <>
                                        {' → '}
                                        <Link
                                            href={`/applications/${session.application.id}`}
                                            className="hover:text-brand-600"
                                        >
                                            {session.application.name}
                                        </Link>
                                    </>
                                ) : (
                                    session.platform === 'website' && (
                                        <span className="font-normal text-slate-500">
                                            {' '}
                                            (Website)
                                        </span>
                                    )
                                )}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs font-medium text-slate-500">Testing Date</dt>
                            <dd className="mt-0.5 text-slate-800">
                                {formatDate(session.testing_date)}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs font-medium text-slate-500">Waktu</dt>
                            <dd className="mt-0.5 text-slate-800">
                                {session.start_time || session.end_time
                                    ? `${formatTime(session.start_time)} – ${formatTime(session.end_time)}`
                                    : '-'}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs font-medium text-slate-500">Total Bug</dt>
                            <dd className="mt-0.5 tabular-nums font-medium text-slate-900">
                                {bugs.length} bug
                            </dd>
                        </div>

                        <div>
                            <dt className="text-xs font-medium text-slate-500">App Version</dt>
                            <dd className="mt-0.5 font-mono text-xs text-slate-800">
                                {session.app_version || '-'}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs font-medium text-slate-500">Build Number</dt>
                            <dd className="mt-0.5 font-mono text-xs text-slate-800">
                                {session.build_number || '-'}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs font-medium text-slate-500">Release Version</dt>
                            <dd className="mt-0.5 font-mono text-xs text-slate-800">
                                {session.release_version || '-'}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs font-medium text-slate-500">Build Version</dt>
                            <dd className="mt-0.5 font-mono text-xs text-slate-800">
                                {session.build_version || '-'}
                            </dd>
                        </div>
                    </dl>

                    {session.notes && (
                        <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                            <p className="text-xs font-medium text-slate-500">Catatan</p>
                            <p className="mt-1 whitespace-pre-line text-sm text-slate-700">
                                {session.notes}
                            </p>
                        </div>
                    )}
                </section>

                {/* Bugs in Session */}
                <section className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h3 className="text-base font-semibold text-slate-900">
                                Bug Ditemukan dalam Sesi ({bugs.length})
                            </h3>
                            <p className="text-xs text-slate-500">
                                Daftar bug yang mewarisi konteks pengujian dari sesi ini.
                            </p>
                        </div>
                        <Link
                            href={`/bug-reports/create?test_session_id=${session.id}`}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white transition hover:bg-slate-800"
                        >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                            <span>Catat Bug di Sesi Ini</span>
                        </Link>
                    </div>

                    {bugs.length === 0 ? (
                        <EmptyState
                            icon={Bug}
                            title="Belum ada bug tercatat pada sesi ini"
                            description="Mulai dokumentasikan bug yang ditemukan selama pengujian sesi ini."
                            action={
                                <Link
                                    href={`/bug-reports/create?test_session_id=${session.id}`}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
                                >
                                    <Plus className="h-4 w-4" aria-hidden="true" />
                                    <span>Catat Bug Pertama</span>
                                </Link>
                            }
                        />
                    ) : (
                        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                            <div className="overflow-x-auto">
                                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                                    <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
                                        <tr>
                                            <th className="px-4 py-3 sm:px-5">Bug ID</th>
                                            <th className="px-4 py-3">Judul</th>
                                            <th className="px-4 py-3">Modul</th>
                                            <th className="px-4 py-3">Severity</th>
                                            <th className="px-4 py-3">Priority</th>
                                            <th className="px-4 py-3">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {bugs.map((bug) => (
                                            <tr key={bug.id} className="hover:bg-slate-50/70">
                                                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium text-slate-700 sm:px-5">
                                                    <Link
                                                        href={`/bug-reports/${bug.id}`}
                                                        className="hover:text-brand-600"
                                                    >
                                                        {bug.bug_code}
                                                    </Link>
                                                </td>
                                                <td className="px-4 py-3 font-medium text-slate-900">
                                                    <Link
                                                        href={`/bug-reports/${bug.id}`}
                                                        className="hover:text-brand-600"
                                                    >
                                                        {bug.title}
                                                    </Link>
                                                </td>
                                                <td className="px-4 py-3 text-xs text-slate-600">
                                                    {bug.module_name || '-'}
                                                </td>
                                                <td className="px-4 py-3 text-xs capitalize text-slate-700">
                                                    {bug.severity}
                                                </td>
                                                <td className="px-4 py-3 text-xs capitalize text-slate-700">
                                                    {bug.priority}
                                                </td>
                                                <td className="px-4 py-3 text-xs capitalize text-slate-700">
                                                    {bug.status.replace('_', ' ')}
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

            <TestSessionFormModal
                open={editOpen}
                session={session}
                modules={modules}
                applications={applications}
                onClose={() => setEditOpen(false)}
            />

            <ConfirmDialog
                open={deleteOpen}
                title="Hapus test session?"
                description={
                    bugs.length > 0
                        ? `Test session ini masih memiliki ${bugs.length} bug report aktif. Hapus bug terkait terlebih dahulu sebelum menghapus sesi.`
                        : `Test session "${session.session_code} — ${session.name}" akan dihapus dari daftar aktif.`
                }
                confirmLabel="Ya, Hapus"
                cancelLabel="Batal"
                variant="danger"
                loading={deleteLoading}
                onConfirm={confirmDelete}
                onCancel={() => setDeleteOpen(false)}
            />
        </AppShell>
    );
}
