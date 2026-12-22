import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Download, Info, RotateCcw, Trash2 } from 'lucide-react';
import { AppShell } from '@/layouts/AppShell';
import { Alert } from '@/components/ui/Alert';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { formatBytes, formatDate, formatDateTime } from '@/utils/format';
import type { QaReportItem } from '@/types';

interface ReportHistoryShowProps {
    report: QaReportItem;
    fileExists: boolean;
}

export default function ReportHistoryShow({ report, fileExists }: ReportHistoryShowProps) {
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deleteLoading, setDeleteLoading] = useState(false);

    const summary = report.snapshot_summary;
    const modules = report.selected_modules ?? [];
    const bugs = report.selected_bug_ids ?? [];
    const options = report.report_options ?? {};

    function confirmDelete() {
        setDeleteLoading(true);
        router.delete(`/report-history/${report.id}`, {
            onFinish: () => {
                setDeleteLoading(false);
                setDeleteOpen(false);
            },
        });
    }

    return (
        <AppShell title={report.report_code}>
            <Head title={`${report.report_code} — ${report.report_name}`} />

            <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Link
                        href="/report-history"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
                    >
                        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                        <span>Kembali ke Report History</span>
                    </Link>

                    <div className="flex flex-wrap items-center gap-2">
                        {fileExists && (
                            <a
                                href={`/report-history/${report.id}/download`}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                            >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Download Snapshot</span>
                            </a>
                        )}
                        <Link
                            href={`/report-builder?load_report=${report.id}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Buka di Builder (Data Terbaru)</span>
                        </Link>
                        <button
                            type="button"
                            onClick={() => setDeleteOpen(true)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                        >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Hapus</span>
                        </button>
                    </div>
                </div>

                {!fileExists && (
                    <Alert
                        variant="error"
                        message="File fisik snapshot tidak ditemukan di penyimpanan private."
                    />
                )}

                <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    <span>
                        <strong>Download Snapshot</strong> mengambil file permanen persis saat
                        laporan ini dibuat. <strong>Buka di Builder (Data Terbaru)</strong> akan
                        memuat konfigurasi ini untuk membuat laporan <em>baru</em> dari data terkini
                        tanpa menimpa snapshot lama.
                    </span>
                </div>

                {/* Metadata Card */}
                <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                            {report.report_code}
                        </span>
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold uppercase text-slate-700">
                            {report.export_format}
                        </span>
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs capitalize text-slate-600">
                            {report.report_type} Report
                        </span>
                    </div>
                    <h2 className="mt-2.5 text-xl font-semibold text-slate-900">
                        {report.report_name}
                    </h2>

                    <dl className="mt-4 grid gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                            <dt className="text-xs text-slate-500">Generated Date</dt>
                            <dd className="mt-0.5 text-slate-900">
                                {formatDateTime(report.generated_at)}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs text-slate-500">Generated By</dt>
                            <dd className="mt-0.5 text-slate-900">
                                {report.generator?.name ?? '-'}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs text-slate-500">Nama File</dt>
                            <dd className="mt-0.5 truncate font-mono text-xs text-slate-700">
                                {report.original_file_name}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs text-slate-500">Ukuran File</dt>
                            <dd className="mt-0.5 font-mono text-xs text-slate-900 tabular-nums">
                                {formatBytes(report.file_size)}
                            </dd>
                        </div>

                        <div>
                            <dt className="text-xs text-slate-500">Aplikasi</dt>
                            <dd className="mt-0.5 text-slate-900">
                                {summary?.applications?.join(', ') || '-'}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs text-slate-500">Periode Bug</dt>
                            <dd className="mt-0.5 text-slate-800">
                                {summary?.date_min ? formatDate(summary.date_min) : '-'} s/d{' '}
                                {summary?.date_max ? formatDate(summary.date_max) : '-'}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs text-slate-500">Isi Snapshot</dt>
                            <dd className="mt-0.5 tabular-nums text-slate-800">
                                {summary?.total_bugs ?? 0} bug · {summary?.total_modules ?? 0} modul
                                · {summary?.total_evidences ?? 0} evidence
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs text-slate-500">Orientasi &amp; Evidence</dt>
                            <dd className="mt-0.5 capitalize text-slate-800">
                                {String(options.orientation ?? '-')} ·{' '}
                                {options.evidence_layout === 'one_per_row'
                                    ? '1/baris'
                                    : '2/baris'}
                            </dd>
                        </div>
                    </dl>
                </section>

                {/* Modules & Bug IDs included */}
                <div className="grid gap-6 lg:grid-cols-2">
                    <section className="rounded-xl border border-slate-200 bg-white p-5">
                        <h3 className="text-sm font-semibold text-slate-900">
                            Modul Disertakan ({modules.length})
                        </h3>
                        <ol className="mt-3 space-y-1.5 text-xs">
                            {modules.map((m, idx) => (
                                <li
                                    key={m.module_id}
                                    className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
                                >
                                    <span>
                                        <span className="mr-2 font-mono text-slate-400">
                                            {idx + 1}.
                                        </span>
                                        <span className="font-medium text-slate-800">
                                            {m.module_name}
                                        </span>{' '}
                                        <span className="text-slate-400">
                                            ({m.application_name})
                                        </span>
                                    </span>
                                    <span className="tabular-nums text-slate-600">
                                        {m.bug_count} bug
                                    </span>
                                </li>
                            ))}
                        </ol>
                    </section>

                    <section className="rounded-xl border border-slate-200 bg-white p-5">
                        <h3 className="text-sm font-semibold text-slate-900">
                            Bug Disertakan ({bugs.length})
                        </h3>
                        <div className="mt-3 max-h-72 space-y-1.5 overflow-y-auto text-xs">
                            {bugs.map((b) => (
                                <div
                                    key={`${b.id}-${b.bug_code}`}
                                    className="flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
                                >
                                    <span className="shrink-0 font-mono font-semibold text-slate-700">
                                        {b.bug_code}
                                    </span>
                                    <span className="truncate text-slate-700">{b.title}</span>
                                </div>
                            ))}
                        </div>
                    </section>
                </div>

                {/* Saved Filter & Options JSON */}
                <section className="rounded-xl border border-slate-200 bg-white p-5">
                    <h3 className="text-sm font-semibold text-slate-900">
                        Detail Konfigurasi Tersimpan
                    </h3>
                    <div className="mt-3 grid gap-4 md:grid-cols-2">
                        <div>
                            <p className="mb-1 text-xs font-medium text-slate-500">
                                Filter Configuration
                            </p>
                            <pre className="max-h-56 overflow-auto rounded-lg border border-slate-100 bg-slate-50 p-3 font-mono text-[11px] text-slate-700">
                                {JSON.stringify(report.filter_config ?? {}, null, 2)}
                            </pre>
                        </div>
                        <div>
                            <p className="mb-1 text-xs font-medium text-slate-500">
                                Report Options
                            </p>
                            <pre className="max-h-56 overflow-auto rounded-lg border border-slate-100 bg-slate-50 p-3 font-mono text-[11px] text-slate-700">
                                {JSON.stringify(options, null, 2)}
                            </pre>
                        </div>
                    </div>
                </section>
            </div>

            <ConfirmDialog
                open={deleteOpen}
                title="Hapus snapshot laporan?"
                description={`Snapshot "${report.report_code} — ${report.report_name}" beserta file fisiknya akan dihapus.`}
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
