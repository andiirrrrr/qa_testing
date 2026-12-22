import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Copy, Pencil, Trash2 } from 'lucide-react';
import { AppShell } from '@/layouts/AppShell';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EvidenceManager } from '@/features/evidences/EvidenceManager';
import {
    ENVIRONMENT_LABELS,
    ENVIRONMENT_STYLES,
    PLATFORM_LABELS,
    PLATFORM_STYLES,
    PRIORITY_LABELS,
    PRIORITY_STYLES,
    SEVERITY_LABELS,
    SEVERITY_STYLES,
    STATUS_LABELS,
    STATUS_STYLES,
    SUSPECTED_AREA_LABELS,
    formatDate,
    formatDateTime,
} from '@/utils/format';
import type { BugReportItem, UserPreferences } from '@/types';

interface BugReportShowProps {
    bugReport: BugReportItem;
    uploadSettings: Required<UserPreferences>;
}

export default function BugReportShow({ bugReport, uploadSettings }: BugReportShowProps) {
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deleteLoading, setDeleteLoading] = useState(false);

    function confirmDelete() {
        setDeleteLoading(true);
        router.delete(`/bug-reports/${bugReport.id}`, {
            onFinish: () => {
                setDeleteLoading(false);
                setDeleteOpen(false);
            },
        });
    }

    const steps = bugReport.steps ?? [];
    const hasDeviceInfo =
        bugReport.device_name ||
        bugReport.os_name ||
        bugReport.os_version ||
        bugReport.browser_name ||
        bugReport.browser_version;

    return (
        <AppShell title={bugReport.bug_code}>
            <Head title={`${bugReport.bug_code} — ${bugReport.title}`} />

            <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link
                        href="/bug-reports"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-slate-900"
                    >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        <span>Kembali ke Bug Reports</span>
                    </Link>

                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            href={`/bug-reports/${bugReport.id}/edit`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                        >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                        </Link>
                        <button
                            type="button"
                            onClick={() => router.post(`/bug-reports/${bugReport.id}/duplicate`)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                        >
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Duplikasi</span>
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

                {/* Header Card */}
                <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                            {bugReport.bug_code}
                        </span>
                        <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${SEVERITY_STYLES[bugReport.severity]}`}
                        >
                            Severity: {SEVERITY_LABELS[bugReport.severity]}
                        </span>
                        <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${PRIORITY_STYLES[bugReport.priority]}`}
                        >
                            Priority: {PRIORITY_LABELS[bugReport.priority]}
                        </span>
                        <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[bugReport.status]}`}
                        >
                            {STATUS_LABELS[bugReport.status]}
                        </span>
                    </div>

                    <h2 className="mt-3 text-xl font-semibold tracking-tight text-slate-900">
                        {bugReport.title}
                    </h2>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <span
                            className={`inline-flex rounded-full border px-2 py-0.5 font-medium ${PLATFORM_STYLES[bugReport.platform]}`}
                        >
                            {PLATFORM_LABELS[bugReport.platform]}
                        </span>
                        <span
                            className={`inline-flex rounded-full border px-2 py-0.5 font-medium ${ENVIRONMENT_STYLES[bugReport.environment]}`}
                        >
                            {ENVIRONMENT_LABELS[bugReport.environment]}
                        </span>
                        {bugReport.is_context_overridden && (
                            <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-medium text-amber-700">
                                Konteks di-override dari Test Session
                            </span>
                        )}
                    </div>

                    <dl className="mt-5 grid gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                            <dt className="text-xs font-medium text-slate-500">Modul</dt>
                            <dd className="mt-0.5 font-medium text-slate-900">
                                {bugReport.module ? (
                                    <Link
                                        href={`/modules/${bugReport.module.id}`}
                                        className="hover:text-brand-600"
                                    >
                                        {bugReport.module.name}
                                    </Link>
                                ) : (
                                    '-'
                                )}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs font-medium text-slate-500">Aplikasi</dt>
                            <dd className="mt-0.5 font-medium text-slate-900">
                                {bugReport.application ? (
                                    <Link
                                        href={`/applications/${bugReport.application.id}`}
                                        className="hover:text-brand-600"
                                    >
                                        {bugReport.application.name}
                                    </Link>
                                ) : bugReport.platform === 'website' ? (
                                    <span className="text-slate-600">Website (Tanpa Aplikasi)</span>
                                ) : (
                                    '-'
                                )}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs font-medium text-slate-500">Test Session</dt>
                            <dd className="mt-0.5">
                                {bugReport.test_session ? (
                                    <Link
                                        href={`/test-sessions/${bugReport.test_session.id}`}
                                        className="font-medium text-brand-600 hover:underline"
                                    >
                                        {bugReport.test_session.session_code} —{' '}
                                        {bugReport.test_session.name}
                                    </Link>
                                ) : (
                                    '-'
                                )}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs font-medium text-slate-500">Discovered Date</dt>
                            <dd className="mt-0.5 text-slate-800">
                                {formatDate(bugReport.discovered_date)}
                            </dd>
                        </div>

                        <div>
                            <dt className="text-xs font-medium text-slate-500">App Version</dt>
                            <dd className="mt-0.5 font-mono text-xs text-slate-800">
                                {bugReport.app_version || '-'}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs font-medium text-slate-500">Build Number</dt>
                            <dd className="mt-0.5 font-mono text-xs text-slate-800">
                                {bugReport.build_number || '-'}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs font-medium text-slate-500">Release Version</dt>
                            <dd className="mt-0.5 font-mono text-xs text-slate-800">
                                {bugReport.release_version || '-'}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs font-medium text-slate-500">Build Version</dt>
                            <dd className="mt-0.5 font-mono text-xs text-slate-800">
                                {bugReport.build_version || '-'}
                            </dd>
                        </div>
                    </dl>
                </section>

                {/* Bug Details */}
                <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                    <h3 className="text-base font-semibold text-slate-900">Detail Bug</h3>

                    <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                            Deskripsi
                        </p>
                        <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-800">
                            {bugReport.description}
                        </p>
                    </div>

                    {bugReport.preconditions && (
                        <div>
                            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                                Preconditions
                            </p>
                            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-800">
                                {bugReport.preconditions}
                            </p>
                        </div>
                    )}

                    <div className="grid gap-4 pt-1 md:grid-cols-2">
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-4">
                            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                                Expected Result
                            </p>
                            <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-800">
                                {bugReport.expected_result}
                            </p>
                        </div>
                        <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-4">
                            <p className="text-xs font-semibold uppercase tracking-wide text-rose-800">
                                Actual Result
                            </p>
                            <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-800">
                                {bugReport.actual_result}
                            </p>
                        </div>
                    </div>
                </section>

                {/* Reproduction Steps */}
                <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                    <h3 className="text-base font-semibold text-slate-900">
                        Langkah Reproduksi ({steps.length})
                    </h3>
                    {steps.length === 0 ? (
                        <p className="mt-2 text-sm text-slate-500">
                            Belum ada langkah reproduksi yang dicatat.
                        </p>
                    ) : (
                        <ol className="mt-3 space-y-2">
                            {steps.map((step) => (
                                <li
                                    key={step.id ?? step.step_number}
                                    className="flex items-start gap-3 rounded-lg border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-800"
                                >
                                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold tabular-nums text-slate-700">
                                        {step.step_number}
                                    </span>
                                    <span className="whitespace-pre-line">{step.instruction}</span>
                                </li>
                            ))}
                        </ol>
                    )}
                </section>

                {/* Analysis & Device Info */}
                <div className="grid gap-6 lg:grid-cols-2">
                    <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                        <h3 className="text-base font-semibold text-slate-900">Analisis Awal QA</h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                            Dugaan awal QA — bukan root cause yang sudah dikonfirmasi developer.
                        </p>

                        <dl className="mt-4 space-y-3 text-sm">
                            <div>
                                <dt className="text-xs font-medium text-slate-500">
                                    Suspected Area
                                </dt>
                                <dd className="mt-0.5 font-medium text-slate-800">
                                    {bugReport.suspected_area
                                        ? SUSPECTED_AREA_LABELS[bugReport.suspected_area]
                                        : '-'}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-xs font-medium text-slate-500">
                                    Suspected Cause
                                </dt>
                                <dd className="mt-0.5 whitespace-pre-line text-slate-800">
                                    {bugReport.suspected_cause || '-'}
                                </dd>
                            </div>
                        </dl>
                    </section>

                    <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                        <h3 className="text-base font-semibold text-slate-900">
                            Informasi Perangkat &amp; Browser
                        </h3>
                        {hasDeviceInfo ? (
                            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                                <div>
                                    <dt className="text-xs font-medium text-slate-500">Device</dt>
                                    <dd className="mt-0.5 text-slate-800">
                                        {bugReport.device_name || '-'}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-xs font-medium text-slate-500">OS</dt>
                                    <dd className="mt-0.5 text-slate-800">
                                        {[bugReport.os_name, bugReport.os_version]
                                            .filter(Boolean)
                                            .join(' ') || '-'}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-xs font-medium text-slate-500">Browser</dt>
                                    <dd className="mt-0.5 text-slate-800">
                                        {[bugReport.browser_name, bugReport.browser_version]
                                            .filter(Boolean)
                                            .join(' ') || '-'}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-xs font-medium text-slate-500">
                                        Diperbarui
                                    </dt>
                                    <dd className="mt-0.5 text-xs text-slate-600">
                                        {formatDateTime(bugReport.updated_at)}
                                    </dd>
                                </div>
                            </dl>
                        ) : (
                            <p className="mt-3 text-sm text-slate-500">
                                Tidak ada informasi perangkat atau browser yang dicatat.
                            </p>
                        )}
                    </section>
                </div>

                {/* Evidence / Screenshots Manager */}
                <EvidenceManager
                    bugReportId={bugReport.id}
                    initialEvidences={bugReport.evidences ?? []}
                    uploadSettings={uploadSettings}
                />
            </div>

            <ConfirmDialog
                open={deleteOpen}
                title="Hapus bug report?"
                description={`Bug report "${bugReport.bug_code} — ${bugReport.title}" akan dihapus dari daftar aktif.`}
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
