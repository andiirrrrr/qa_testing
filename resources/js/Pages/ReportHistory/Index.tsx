import { useEffect, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { Download, Eye, History, Search, Trash2, X } from 'lucide-react';
import { AppShell } from '@/layouts/AppShell';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { formatBytes, formatDateTime } from '@/utils/format';
import type { Paginated, QaReportItem } from '@/types';

interface ReportHistoryIndexProps {
    reports: Paginated<QaReportItem>;
    applications: string[];
    filters: {
        search: string;
        export_format: string;
        report_type: string;
        application: string;
        date_from: string;
        date_to: string;
    };
}

const FORMAT_STYLES: Record<string, string> = {
    pdf: 'border-rose-200 bg-rose-50 text-rose-700',
    docx: 'border-blue-200 bg-blue-50 text-blue-700',
    xlsx: 'border-emerald-200 bg-emerald-50 text-emerald-700',
};

export default function ReportHistoryIndex({
    reports,
    applications,
    filters,
}: ReportHistoryIndexProps) {
    const [search, setSearch] = useState(filters.search);
    const [exportFormat, setExportFormat] = useState(filters.export_format);
    const [reportType, setReportType] = useState(filters.report_type);
    const [application, setApplication] = useState(filters.application);
    const [dateFrom, setDateFrom] = useState(filters.date_from);
    const [dateTo, setDateTo] = useState(filters.date_to);

    const [deleting, setDeleting] = useState<QaReportItem | null>(null);
    const [deleteLoading, setDeleteLoading] = useState(false);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            if (
                search === filters.search &&
                exportFormat === filters.export_format &&
                reportType === filters.report_type &&
                application === filters.application &&
                dateFrom === filters.date_from &&
                dateTo === filters.date_to
            ) {
                return;
            }
            router.get(
                '/report-history',
                {
                    search: search.trim() || undefined,
                    export_format: exportFormat || undefined,
                    report_type: reportType || undefined,
                    application: application || undefined,
                    date_from: dateFrom || undefined,
                    date_to: dateTo || undefined,
                },
                { preserveState: true, preserveScroll: true, replace: true },
            );
        }, 250);
        return () => window.clearTimeout(timer);
    }, [search, exportFormat, reportType, application, dateFrom, dateTo, filters]);

    function handleReset() {
        setSearch('');
        setExportFormat('');
        setReportType('');
        setApplication('');
        setDateFrom('');
        setDateTo('');
        router.get('/report-history', {}, { preserveState: true, replace: true });
    }

    function confirmDelete() {
        if (!deleting) return;
        setDeleteLoading(true);
        router.delete(`/report-history/${deleting.id}`, {
            preserveScroll: true,
            onFinish: () => {
                setDeleteLoading(false);
                setDeleting(null);
            },
        });
    }

    const hasFilters =
        filters.search !== '' ||
        filters.export_format !== '' ||
        filters.report_type !== '' ||
        filters.application !== '' ||
        filters.date_from !== '' ||
        filters.date_to !== '';

    return (
        <AppShell title="Report History">
            <Head title="Report History" />

            <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-slate-500">
                        Arsip snapshot permanen setiap laporan yang pernah diekspor. Perubahan atau
                        penghapusan bug asli tidak akan mengubah file snapshot lama.
                    </p>
                    <Link
                        href="/report-builder"
                        className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-slate-800"
                    >
                        Buat Laporan Baru
                    </Link>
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
                                placeholder="Cari kode laporan, nama laporan, atau nama file..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="block w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm"
                            />
                        </div>

                        <select
                            value={exportFormat}
                            onChange={(e) => setExportFormat(e.target.value)}
                            aria-label="Filter format"
                            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 md:w-36"
                        >
                            <option value="">Semua Format</option>
                            <option value="pdf">PDF</option>
                            <option value="docx">DOCX</option>
                            <option value="xlsx">XLSX</option>
                        </select>

                        <select
                            value={reportType}
                            onChange={(e) => setReportType(e.target.value)}
                            aria-label="Filter tipe"
                            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 md:w-36"
                        >
                            <option value="">Semua Tipe</option>
                            <option value="summary">Summary</option>
                            <option value="individual">Individual</option>
                        </select>

                        <select
                            value={application}
                            onChange={(e) => setApplication(e.target.value)}
                            aria-label="Filter aplikasi"
                            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 md:w-48"
                        >
                            <option value="">Semua Aplikasi</option>
                            {applications.map((name) => (
                                <option key={name} value={name}>
                                    {name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                            <label htmlFor="rh-from">Dari</label>
                            <input
                                id="rh-from"
                                type="date"
                                value={dateFrom}
                                onChange={(e) => setDateFrom(e.target.value)}
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs"
                            />
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                            <label htmlFor="rh-to">Sampai</label>
                            <input
                                id="rh-to"
                                type="date"
                                value={dateTo}
                                onChange={(e) => setDateTo(e.target.value)}
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs"
                            />
                        </div>
                        {hasFilters && (
                            <button
                                type="button"
                                onClick={handleReset}
                                className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                            >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Reset</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Table */}
                {reports.data.length === 0 ? (
                    <EmptyState
                        icon={History}
                        title={
                            hasFilters
                                ? 'Tidak ada laporan yang cocok'
                                : 'Belum ada riwayat laporan'
                        }
                        description={
                            hasFilters
                                ? 'Coba ubah filter tanggal, format, atau kata kunci pencarian.'
                                : 'Setiap laporan PDF, DOCX, atau XLSX yang diekspor dari Report Builder akan otomatis tersimpan sebagai snapshot di sini.'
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
                                    href="/report-builder"
                                    className="rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
                                >
                                    Buka Report Builder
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
                                        <th className="px-4 py-3 sm:px-5">Laporan</th>
                                        <th className="px-4 py-3">Format &amp; Tipe</th>
                                        <th className="px-4 py-3">Isi Snapshot</th>
                                        <th className="px-4 py-3">Ukuran</th>
                                        <th className="px-4 py-3">Tanggal Generate</th>
                                        <th className="px-4 py-3 text-right sm:px-5">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {reports.data.map((r) => (
                                        <tr key={r.id} className="hover:bg-slate-50/70">
                                            <td className="px-4 py-3.5 sm:px-5">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                        {r.report_code}
                                                    </span>
                                                    <Link
                                                        href={`/report-history/${r.id}`}
                                                        className="font-medium text-slate-900 hover:text-brand-600"
                                                    >
                                                        {r.report_name}
                                                    </Link>
                                                </div>
                                                <p className="mt-0.5 text-xs text-slate-500">
                                                    {r.snapshot_summary?.applications?.join(', ') ||
                                                        '-'}
                                                </p>
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5">
                                                <div className="flex items-center gap-1.5">
                                                    <span
                                                        className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase ${FORMAT_STYLES[r.export_format] ?? ''}`}
                                                    >
                                                        {r.export_format}
                                                    </span>
                                                    <span className="text-xs capitalize text-slate-600">
                                                        {r.report_type}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                                                {r.snapshot_summary?.total_bugs ?? 0} bug ·{' '}
                                                {r.snapshot_summary?.total_modules ?? 0} modul ·{' '}
                                                {r.snapshot_summary?.total_evidences ?? 0} evidence
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-slate-600 tabular-nums">
                                                {formatBytes(r.file_size)}
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-500">
                                                {formatDateTime(r.generated_at)}
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5 text-right sm:px-5">
                                                <div className="inline-flex items-center gap-1">
                                                    <a
                                                        href={`/report-history/${r.id}/download`}
                                                        className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                                                        title="Download Snapshot"
                                                        aria-label={`Download ${r.report_code}`}
                                                    >
                                                        <Download className="h-4 w-4" />
                                                    </a>
                                                    <Link
                                                        href={`/report-history/${r.id}`}
                                                        className="rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                                                        title="Lihat Detail Konfigurasi"
                                                        aria-label={`Detail ${r.report_code}`}
                                                    >
                                                        <Eye className="h-4 w-4" />
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleting(r)}
                                                        className="rounded-md p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                                                        title="Hapus Snapshot"
                                                        aria-label={`Hapus ${r.report_code}`}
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
                            from={reports.from}
                            to={reports.to}
                            total={reports.total}
                            links={reports.links}
                        />
                    </div>
                )}
            </div>

            <ConfirmDialog
                open={deleting !== null}
                title="Hapus snapshot laporan?"
                description={`Snapshot "${deleting?.report_code ?? ''} — ${deleting?.report_name ?? ''}" beserta file fisiknya akan dihapus.`}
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
