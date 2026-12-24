import { useState } from 'react';
import { ArrowLeft, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';
import {
    ENVIRONMENT_LABELS,
    PLATFORM_LABELS,
    PRIORITY_LABELS,
    PRIORITY_STYLES,
    SEVERITY_LABELS,
    SEVERITY_STYLES,
    STATUS_LABELS,
    STATUS_STYLES,
    SUSPECTED_AREA_LABELS,
    formatDate,
    formatDateTime,
    formatTime,
} from '@/utils/format';
import type { BugReportItem } from '@/types';
import type { ReportPreviewPayload } from './types';

interface ReportPreviewProps {
    payload: ReportPreviewPayload;
    exporting: boolean;
    onBack: () => void;
    onExport: () => void;
}

function sanitizeSheetName(name: string): string {
    const clean = `Module - ${name}`.replace(/[\\/?*[\]:]/g, ' ').trim();
    return clean.length > 31 ? clean.slice(0, 31) : clean;
}

function EvidenceGrid({ bug, twoPerRow }: { bug: BugReportItem; twoPerRow: boolean }) {
    const evidences = bug.evidences ?? [];
    if (evidences.length === 0) {
        return <p className="text-xs italic text-slate-400">Tidak ada screenshot evidence.</p>;
    }

    return (
        <div className={`grid gap-3 ${twoPerRow ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
            {evidences.map((ev, idx) => (
                <figure
                    key={ev.id}
                    className="break-inside-avoid overflow-hidden rounded-lg border border-slate-200 bg-white"
                >
                    <div className="flex items-center justify-center bg-slate-50 p-2">
                        <img
                            src={ev.image_url}
                            alt={ev.title}
                            className={`w-full object-contain ${twoPerRow ? 'max-h-52' : 'max-h-96'}`}
                        />
                    </div>
                    <figcaption className="border-t border-slate-100 px-3 py-2 text-xs">
                        <span className="font-semibold text-slate-900">
                            Gambar {String(idx + 1).padStart(2, '0')} — {ev.title}
                        </span>
                        {ev.caption && (
                            <p className="mt-0.5 text-slate-600">{ev.caption}</p>
                        )}
                    </figcaption>
                </figure>
            ))}
        </div>
    );
}

function XlsxPreview({ payload }: { payload: ReportPreviewPayload }) {
    const moduleSheets = payload.modules_grouped.map((g) => ({
        key: `mod-${g.module_id}`,
        label: sanitizeSheetName(g.module_name),
        group: g,
    }));

    const tabs = [
        { key: 'summary', label: 'Summary' },
        { key: 'bugs', label: 'Bug Reports' },
        ...(payload.options.include_evidence ? [{ key: 'evidence', label: 'Evidence' }] : []),
        ...(payload.options.include_testing_info
            ? [{ key: 'sessions', label: 'Testing Information' }]
            : []),
        ...moduleSheets.map((s) => ({ key: s.key, label: s.label })),
    ];

    const [activeTab, setActiveTab] = useState(tabs[0]?.key ?? 'summary');
    const activeModuleSheet = moduleSheets.find((s) => s.key === activeTab);

    return (
        <div className="overflow-hidden rounded-xl border border-slate-300 bg-white">
            {/* Sheet Content */}
            <div className="overflow-x-auto p-4">
                {activeTab === 'summary' && (
                    <div className="space-y-4">
                        <div>
                            <h3 className="text-base font-semibold text-slate-900">
                                {payload.meta.report_title}
                            </h3>
                            <p className="text-xs text-slate-500">
                                Aplikasi: {payload.meta.applications.join(', ') || '-'} · Periode:{' '}
                                {payload.meta.date_min ? formatDate(payload.meta.date_min) : '-'} s/d{' '}
                                {payload.meta.date_max ? formatDate(payload.meta.date_max) : '-'}
                            </p>
                        </div>

                        <div className="grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
                            <div className="border border-slate-200 bg-slate-50 p-3">
                                <p className="text-[11px] text-slate-500">Total Bug</p>
                                <p className="tabular-nums text-xl font-semibold text-slate-900">
                                    {payload.summary.total_bugs}
                                </p>
                            </div>
                            <div className="border border-slate-200 bg-slate-50 p-3">
                                <p className="text-[11px] text-slate-500">Modul</p>
                                <p className="tabular-nums text-xl font-semibold text-slate-900">
                                    {payload.summary.total_modules}
                                </p>
                            </div>
                            <div className="border border-slate-200 bg-slate-50 p-3">
                                <p className="text-[11px] text-slate-500">Test Session</p>
                                <p className="tabular-nums text-xl font-semibold text-slate-900">
                                    {payload.summary.total_sessions}
                                </p>
                            </div>
                            <div className="border border-slate-200 bg-slate-50 p-3">
                                <p className="text-[11px] text-slate-500">Evidence</p>
                                <p className="tabular-nums text-xl font-semibold text-slate-900">
                                    {payload.summary.total_evidences}
                                </p>
                            </div>
                        </div>

                        <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
                            <table className="w-full border-collapse border border-slate-300 text-xs">
                                <thead>
                                    <tr className="bg-slate-100">
                                        <th className="border border-slate-300 px-2.5 py-1.5 text-left">
                                            Severity
                                        </th>
                                        <th className="border border-slate-300 px-2.5 py-1.5 text-right">
                                            Jumlah
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(['critical', 'high', 'medium', 'low'] as const).map((sev) => (
                                        <tr key={sev}>
                                            <td className="border border-slate-300 px-2.5 py-1.5">
                                                {SEVERITY_LABELS[sev]}
                                            </td>
                                            <td className="border border-slate-300 px-2.5 py-1.5 text-right tabular-nums">
                                                {payload.summary.by_severity[sev]}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>

                            <table className="w-full border-collapse border border-slate-300 text-xs">
                                <thead>
                                    <tr className="bg-slate-100">
                                        <th className="border border-slate-300 px-2.5 py-1.5 text-left">
                                            Priority
                                        </th>
                                        <th className="border border-slate-300 px-2.5 py-1.5 text-right">
                                            Jumlah
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(['high', 'medium', 'low'] as const).map((pri) => (
                                        <tr key={pri}>
                                            <td className="border border-slate-300 px-2.5 py-1.5">
                                                {PRIORITY_LABELS[pri]}
                                            </td>
                                            <td className="border border-slate-300 px-2.5 py-1.5 text-right tabular-nums">
                                                {payload.summary.by_priority[pri]}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {(activeTab === 'bugs' || activeModuleSheet) && (
                    <table className="min-w-full border-collapse border border-slate-300 text-xs">
                        <thead>
                            <tr className="bg-slate-100">
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Bug ID
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Bug Title
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Application
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Module
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Session
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Platform
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Env
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Severity
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Priority
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Status
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Date
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {(activeModuleSheet ? activeModuleSheet.group.bugs : payload.bugs).map(
                                (bug) => (
                                    <tr key={bug.id}>
                                        <td className="whitespace-nowrap border border-slate-300 px-2 py-1.5 font-mono">
                                            {bug.bug_code}
                                        </td>
                                        <td className="border border-slate-300 px-2 py-1.5">
                                            {bug.title}
                                        </td>
                                        <td className="border border-slate-300 px-2 py-1.5">
                                            {bug.application?.name ??
                                                (bug.platform === 'website' ? 'Website' : '-')}
                                        </td>
                                        <td className="border border-slate-300 px-2 py-1.5">
                                            {bug.module?.name ?? '-'}
                                        </td>
                                        <td className="border border-slate-300 px-2 py-1.5 font-mono">
                                            {bug.test_session?.session_code ?? '-'}
                                        </td>
                                        <td className="border border-slate-300 px-2 py-1.5">
                                            {PLATFORM_LABELS[bug.platform]}
                                        </td>
                                        <td className="border border-slate-300 px-2 py-1.5">
                                            {ENVIRONMENT_LABELS[bug.environment]}
                                        </td>
                                        <td className="border border-slate-300 px-2 py-1.5">
                                            {SEVERITY_LABELS[bug.severity]}
                                        </td>
                                        <td className="border border-slate-300 px-2 py-1.5">
                                            {PRIORITY_LABELS[bug.priority]}
                                        </td>
                                        <td className="border border-slate-300 px-2 py-1.5">
                                            {STATUS_LABELS[bug.status]}
                                        </td>
                                        <td className="whitespace-nowrap border border-slate-300 px-2 py-1.5">
                                            {formatDate(bug.discovered_date)}
                                        </td>
                                    </tr>
                                ),
                            )}
                        </tbody>
                    </table>
                )}

                {activeTab === 'evidence' && (
                    <table className="min-w-full border-collapse border border-slate-300 text-xs">
                        <thead>
                            <tr className="bg-slate-100">
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Bug ID
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Image Number
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Image Title
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Caption
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Evidence Image
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {payload.evidences.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={5}
                                        className="border border-slate-300 px-3 py-4 text-center text-slate-400"
                                    >
                                        Tidak ada evidence pada pilihan bug ini.
                                    </td>
                                </tr>
                            ) : (
                                payload.evidences.map((ev) => (
                                    <tr key={ev.id}>
                                        <td className="whitespace-nowrap border border-slate-300 px-2 py-1.5 font-mono">
                                            {ev.bug_code}
                                        </td>
                                        <td className="whitespace-nowrap border border-slate-300 px-2 py-1.5">
                                            {ev.image_number}
                                        </td>
                                        <td className="border border-slate-300 px-2 py-1.5">
                                            {ev.title}
                                        </td>
                                        <td className="border border-slate-300 px-2 py-1.5">
                                            {ev.caption || '-'}
                                        </td>
                                        <td className="border border-slate-300 p-2">
                                            <img
                                                src={ev.image_url}
                                                alt={ev.title}
                                                className="h-20 w-32 object-contain"
                                            />
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                )}

                {activeTab === 'sessions' && (
                    <table className="min-w-full border-collapse border border-slate-300 text-xs">
                        <thead>
                            <tr className="bg-slate-100">
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Session Code
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Session Name
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Application
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Platform
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Environment
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Version / Build
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Testing Date
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5 text-left">
                                    Time
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {payload.testing_sessions.map((s) => (
                                <tr key={s.id}>
                                    <td className="whitespace-nowrap border border-slate-300 px-2 py-1.5 font-mono">
                                        {s.session_code}
                                    </td>
                                    <td className="border border-slate-300 px-2 py-1.5">{s.name}</td>
                                    <td className="border border-slate-300 px-2 py-1.5">
                                        {s.application?.name ??
                                            (s.platform === 'website' ? 'Website' : '-')}
                                    </td>
                                    <td className="border border-slate-300 px-2 py-1.5">
                                        {PLATFORM_LABELS[s.platform]}
                                    </td>
                                    <td className="border border-slate-300 px-2 py-1.5">
                                        {ENVIRONMENT_LABELS[s.environment]}
                                    </td>
                                    <td className="border border-slate-300 px-2 py-1.5 font-mono">
                                        {[s.app_version, s.build_number, s.release_version, s.build_version]
                                            .filter(Boolean)
                                            .join(' · ') || '-'}
                                    </td>
                                    <td className="whitespace-nowrap border border-slate-300 px-2 py-1.5">
                                        {formatDate(s.testing_date)}
                                    </td>
                                    <td className="whitespace-nowrap border border-slate-300 px-2 py-1.5">
                                        {s.start_time || s.end_time
                                            ? `${formatTime(s.start_time)}–${formatTime(s.end_time)}`
                                            : '-'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Excel Bottom Sheet Tabs */}
            <div className="flex flex-wrap items-center gap-1 border-t border-slate-300 bg-slate-100 px-3 py-1.5">
                {tabs.map((tab) => (
                    <button
                        key={tab.key}
                        type="button"
                        onClick={() => setActiveTab(tab.key)}
                        className={`rounded-t-md border px-3 py-1 text-xs font-medium transition ${
                            activeTab === tab.key
                                ? 'border-emerald-600 bg-white text-emerald-700'
                                : 'border-transparent text-slate-600 hover:bg-slate-200/70'
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>
        </div>
    );
}

export function ReportPreview({ payload, exporting, onBack, onExport }: ReportPreviewProps) {
    const { meta, options, summary, testing_sessions, modules_grouped } = payload;
    const isLandscape = options.orientation === 'landscape';
    const isXlsx = meta.export_format === 'xlsx';
    const isDocx = meta.export_format === 'docx';

    return (
        <div className="space-y-5">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={onBack}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Kembali ke Konfigurasi</span>
                    </button>
                    <div className="text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 font-semibold uppercase text-slate-900">
                            {isXlsx ? (
                                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                                <FileText className="h-3.5 w-3.5 text-brand-600" />
                            )}
                            {meta.export_format}
                        </span>{' '}
                        · {meta.report_type === 'summary' ? 'Summary Report' : 'Individual Bug Report'}{' '}
                        · {options.orientation} · {summary.total_bugs} bug · {summary.total_evidences}{' '}
                        evidence
                    </div>
                </div>

                <button
                    type="button"
                    disabled={exporting || summary.total_bugs === 0}
                    onClick={onExport}
                    className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-50"
                >
                    {exporting ? (
                        <Spinner className="h-3.5 w-3.5 text-white" />
                    ) : (
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                        {exporting
                            ? `Membuat ${meta.export_format.toUpperCase()}...`
                            : `Export & Download ${meta.export_format.toUpperCase()}`}
                    </span>
                </button>
            </div>

            {summary.total_bugs === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                    Tidak ada bug yang sesuai dengan filter dan pilihan saat ini.
                </div>
            ) : isXlsx ? (
                <XlsxPreview payload={payload} />
            ) : (
                <div className="rounded-xl bg-slate-200/70 p-4 sm:p-6">
                    <div
                        className={`mx-auto rounded-lg border border-slate-300 bg-white p-6 shadow-sm sm:p-10 ${
                            isLandscape ? 'max-w-6xl' : 'max-w-4xl'
                        }`}
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between border-b border-slate-200 pb-2 text-[11px] text-slate-500">
                            <span>{options.header_text || 'QA Bug Report'}</span>
                            <span className="uppercase">
                                {isDocx ? 'Word Document (Editable)' : `PDF · ${options.orientation}`}
                            </span>
                        </div>

                        {/* Cover / Title */}
                        <header className="mt-6 border-b-2 border-slate-900 pb-4">
                            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                                {meta.report_title}
                            </h2>
                            {meta.report_description && (
                                <p className="mt-1.5 text-sm text-slate-600">
                                    {meta.report_description}
                                </p>
                            )}
                            <p className="mt-2 text-xs text-slate-500">
                                Aplikasi: {meta.applications.join(', ') || '-'} · Dibuat:{' '}
                                {formatDateTime(meta.generated_at)}
                            </p>
                        </header>

                        {/* Summary */}
                        {options.include_summary && (
                            <section className="mt-6 space-y-3">
                                <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
                                    Ringkasan Hasil Pengujian
                                </h3>
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                    <div className="rounded-lg border border-slate-200 p-3">
                                        <p className="text-[11px] text-slate-500">Total Bug</p>
                                        <p className="tabular-nums text-xl font-bold text-slate-900">
                                            {summary.total_bugs}
                                        </p>
                                    </div>
                                    <div className="rounded-lg border border-slate-200 p-3">
                                        <p className="text-[11px] text-slate-500">Modul</p>
                                        <p className="tabular-nums text-xl font-bold text-slate-900">
                                            {summary.total_modules}
                                        </p>
                                    </div>
                                    <div className="rounded-lg border border-slate-200 p-3">
                                        <p className="text-[11px] text-slate-500">Test Sessions</p>
                                        <p className="tabular-nums text-xl font-bold text-slate-900">
                                            {summary.total_sessions}
                                        </p>
                                    </div>
                                    <div className="rounded-lg border border-slate-200 p-3">
                                        <p className="text-[11px] text-slate-500">Evidence</p>
                                        <p className="tabular-nums text-xl font-bold text-slate-900">
                                            {summary.total_evidences}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex flex-wrap gap-2 text-xs">
                                    {(['critical', 'high', 'medium', 'low'] as const).map((sev) => (
                                        <span
                                            key={sev}
                                            className={`rounded-full border px-2.5 py-0.5 font-medium ${SEVERITY_STYLES[sev]}`}
                                        >
                                            {SEVERITY_LABELS[sev]}: {summary.by_severity[sev]}
                                        </span>
                                    ))}
                                </div>
                            </section>
                        )}

                        {/* Testing Information */}
                        {options.include_testing_info && testing_sessions.length > 0 && (
                            <section className="mt-6 space-y-2.5">
                                <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
                                    Informasi Testing
                                </h3>
                                <div className="overflow-x-auto">
                                    <table className="w-full border-collapse border border-slate-200 text-xs">
                                        <thead className="bg-slate-50">
                                            <tr>
                                                <th className="border border-slate-200 px-2.5 py-1.5 text-left">
                                                    Session
                                                </th>
                                                <th className="border border-slate-200 px-2.5 py-1.5 text-left">
                                                    Aplikasi
                                                </th>
                                                <th className="border border-slate-200 px-2.5 py-1.5 text-left">
                                                    Platform / Env
                                                </th>
                                                <th className="border border-slate-200 px-2.5 py-1.5 text-left">
                                                    Versi / Build
                                                </th>
                                                <th className="border border-slate-200 px-2.5 py-1.5 text-left">
                                                    Tanggal
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {testing_sessions.map((s) => (
                                                <tr key={s.id}>
                                                    <td className="border border-slate-200 px-2.5 py-1.5">
                                                        <span className="font-mono font-medium">
                                                            {s.session_code}
                                                        </span>{' '}
                                                        — {s.name}
                                                    </td>
                                                    <td className="border border-slate-200 px-2.5 py-1.5">
                                                        <span className="font-medium text-slate-900">
                                                            {s.application?.name ??
                                                                (s.platform === 'website'
                                                                    ? 'Website'
                                                                    : '-')}
                                                        </span>
                                                        {s.module && (
                                                            <span className="block text-[11px] text-slate-500">
                                                                {s.module.name}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="border border-slate-200 px-2.5 py-1.5">
                                                        {PLATFORM_LABELS[s.platform]} ·{' '}
                                                        {ENVIRONMENT_LABELS[s.environment]}
                                                    </td>
                                                    <td className="border border-slate-200 px-2.5 py-1.5 font-mono">
                                                        {[
                                                            s.app_version,
                                                            s.build_number,
                                                            s.release_version,
                                                            s.build_version,
                                                        ]
                                                            .filter(Boolean)
                                                            .join(' · ') || '-'}
                                                    </td>
                                                    <td className="border border-slate-200 px-2.5 py-1.5">
                                                        {formatDate(s.testing_date)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </section>
                        )}

                        {/* Modules & Bugs */}
                        <div className="mt-8 space-y-8">
                            {modules_grouped.map((group, groupIdx) => (
                                <section key={group.module_id} className="space-y-4">
                                    {groupIdx > 0 && options.page_break_per_module && (
                                        <div className="flex items-center gap-2 py-2 text-[10px] font-medium uppercase tracking-widest text-slate-400">
                                            <div className="h-px flex-1 border-t border-dashed border-slate-300" />
                                            <span>Page Break (Modul)</span>
                                            <div className="h-px flex-1 border-t border-dashed border-slate-300" />
                                        </div>
                                    )}

                                    <div className="border-b border-slate-300 pb-1.5">
                                        <h3 className="text-base font-bold text-slate-900">
                                            Modul: {group.module_name}{' '}
                                            <span className="text-xs font-normal text-slate-500">
                                                ({group.bug_count} bug)
                                            </span>
                                        </h3>
                                    </div>

                                    {meta.report_type === 'summary' ? (
                                        <table className="w-full border-collapse border border-slate-200 text-xs">
                                            <thead className="bg-slate-50">
                                                <tr>
                                                    <th className="border border-slate-200 px-2.5 py-1.5 text-left">
                                                        Bug ID
                                                    </th>
                                                    <th className="border border-slate-200 px-2.5 py-1.5 text-left">
                                                        Judul
                                                    </th>
                                                    <th className="border border-slate-200 px-2.5 py-1.5 text-left">
                                                        Severity
                                                    </th>
                                                    <th className="border border-slate-200 px-2.5 py-1.5 text-left">
                                                        Priority
                                                    </th>
                                                    <th className="border border-slate-200 px-2.5 py-1.5 text-left">
                                                        Status
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {group.bugs.map((bug) => (
                                                    <tr key={bug.id}>
                                                        <td className="whitespace-nowrap border border-slate-200 px-2.5 py-1.5 font-mono">
                                                            {bug.bug_code}
                                                        </td>
                                                        <td className="border border-slate-200 px-2.5 py-1.5 font-medium text-slate-900">
                                                            {bug.title}
                                                        </td>
                                                        <td className="border border-slate-200 px-2.5 py-1.5">
                                                            {SEVERITY_LABELS[bug.severity]}
                                                        </td>
                                                        <td className="border border-slate-200 px-2.5 py-1.5">
                                                            {PRIORITY_LABELS[bug.priority]}
                                                        </td>
                                                        <td className="border border-slate-200 px-2.5 py-1.5">
                                                            {STATUS_LABELS[bug.status]}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    ) : null}

                                    {/* Detailed cards for Individual (or Summary when details/evidence enabled) */}
                                    {(meta.report_type === 'individual' ||
                                        options.include_evidence) && (
                                        <div className="space-y-5">
                                            {group.bugs.map((bug, bugIdx) => (
                                                <article
                                                    key={bug.id}
                                                    className="space-y-3 rounded-lg border border-slate-200 p-4"
                                                >
                                                    {bugIdx > 0 && options.page_break_per_bug && (
                                                        <div className="flex items-center gap-2 pb-1 text-[10px] font-medium uppercase tracking-widest text-slate-400">
                                                            <div className="h-px flex-1 border-t border-dashed border-slate-300" />
                                                            <span>Page Break (Bug)</span>
                                                            <div className="h-px flex-1 border-t border-dashed border-slate-300" />
                                                        </div>
                                                    )}

                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-medium text-white">
                                                            {bug.bug_code}
                                                        </span>
                                                        <span
                                                            className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${SEVERITY_STYLES[bug.severity]}`}
                                                        >
                                                            {SEVERITY_LABELS[bug.severity]}
                                                        </span>
                                                        <span
                                                            className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${PRIORITY_STYLES[bug.priority]}`}
                                                        >
                                                            P: {PRIORITY_LABELS[bug.priority]}
                                                        </span>
                                                        <span
                                                            className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLES[bug.status]}`}
                                                        >
                                                            {STATUS_LABELS[bug.status]}
                                                        </span>
                                                    </div>

                                                    <h4 className="text-sm font-semibold text-slate-900">
                                                        {bug.title}
                                                    </h4>

                                                    <div className="space-y-0.5 border-b border-slate-200 pb-2">
                                                        <p className="text-[11px] text-slate-500">
                                                            {[
                                                                bug.application && `Aplikasi: ${bug.application.name}`,
                                                                `Platform: ${PLATFORM_LABELS[bug.platform]}`,
                                                                `Environment: ${ENVIRONMENT_LABELS[bug.environment]}`,
                                                                [
                                                                    bug.app_version,
                                                                    bug.build_number,
                                                                    bug.release_version,
                                                                    bug.build_version,
                                                                ].some(Boolean) &&
                                                                    `Versi: ${[
                                                                        bug.app_version,
                                                                        bug.build_number,
                                                                        bug.release_version,
                                                                        bug.build_version,
                                                                    ]
                                                                        .filter(Boolean)
                                                                        .join(' / ')}`,
                                                                bug.test_session && `Session: ${bug.test_session.session_code}`,
                                                                `Ditemukan: ${formatDate(bug.discovered_date)}`,
                                                            ]
                                                                .filter(Boolean)
                                                                .join(' · ')}
                                                        </p>
                                                        {options.include_device_info &&
                                                            (bug.device_name ||
                                                                bug.os_name ||
                                                                bug.browser_name) && (
                                                                <p className="text-[11px] text-slate-500">
                                                                    Perangkat:{' '}
                                                                    {[
                                                                        bug.device_name,
                                                                        [bug.os_name, bug.os_version]
                                                                            .filter(Boolean)
                                                                            .join(' '),
                                                                        [
                                                                            bug.browser_name,
                                                                            bug.browser_version,
                                                                        ]
                                                                            .filter(Boolean)
                                                                            .join(' '),
                                                                    ]
                                                                        .filter(Boolean)
                                                                        .join(' · ')}
                                                                </p>
                                                            )}
                                                    </div>

                                                    {options.include_bug_details && (
                                                        <div className="space-y-2 text-xs text-slate-700">
                                                            <p className="whitespace-pre-line">
                                                                {bug.description}
                                                            </p>
                                                            <div className="grid gap-2 sm:grid-cols-2">
                                                                <div className="rounded border border-emerald-200 bg-emerald-50/40 p-2">
                                                                    <p className="font-semibold text-emerald-800">
                                                                        Expected Result
                                                                    </p>
                                                                    <p className="mt-0.5 whitespace-pre-line">
                                                                        {bug.expected_result}
                                                                    </p>
                                                                </div>
                                                                <div className="rounded border border-rose-200 bg-rose-50/40 p-2">
                                                                    <p className="font-semibold text-rose-800">
                                                                        Actual Result
                                                                    </p>
                                                                    <p className="mt-0.5 whitespace-pre-line">
                                                                        {bug.actual_result}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {options.include_bug_details && bug.preconditions && (
                                                        <div className="text-xs">
                                                            <p className="font-semibold text-slate-800">
                                                                Preconditions:
                                                            </p>
                                                            <p className="mt-1 whitespace-pre-line text-slate-700">
                                                                {bug.preconditions}
                                                            </p>
                                                        </div>
                                                    )}

                                                    {options.include_reproduction_steps &&
                                                        (bug.steps?.length ?? 0) > 0 && (
                                                            <div className="text-xs">
                                                                <p className="font-semibold text-slate-800">
                                                                    Langkah Reproduksi:
                                                                </p>
                                                                <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-slate-700">
                                                                    {bug.steps?.map((st) => (
                                                                        <li key={st.step_number}>
                                                                            {st.instruction}
                                                                        </li>
                                                                    ))}
                                                                </ol>
                                                            </div>
                                                        )}

                                                    {options.include_initial_analysis &&
                                                        (bug.suspected_area || bug.suspected_cause) && (
                                                            <div className="rounded border border-slate-100 bg-slate-50 p-2.5 text-xs">
                                                                <p className="font-semibold text-slate-700">
                                                                    Analisis Awal QA (Dugaan):
                                                                </p>
                                                                <p className="mt-0.5 text-slate-600">
                                                                    {[
                                                                        bug.suspected_area && SUSPECTED_AREA_LABELS[bug.suspected_area],
                                                                        bug.suspected_cause,
                                                                    ]
                                                                        .filter(Boolean)
                                                                        .join(' — ')}
                                                                </p>
                                                            </div>
                                                        )}

                                                    {options.include_evidence && (
                                                        <EvidenceGrid
                                                            bug={bug}
                                                            twoPerRow={
                                                                options.evidence_layout ===
                                                                'two_per_row'
                                                            }
                                                        />
                                                    )}
                                                </article>
                                            ))}
                                        </div>
                                    )}
                                </section>
                            ))}
                        </div>

                        {/* Footer */}
                        <footer className="mt-8 flex items-center justify-between border-t border-slate-200 pt-2 text-[11px] text-slate-500">
                            <span>{options.footer_text}</span>
                            {options.show_page_number && <span>Halaman 1 / N</span>}
                        </footer>
                    </div>
                </div>
            )}
        </div>
    );
}
