import { useEffect, useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import axios from 'axios';
import { Download, Eye, FileSpreadsheet, FileText, RotateCcw } from 'lucide-react';
import { AppShell } from '@/layouts/AppShell';
import { Alert } from '@/components/ui/Alert';
import { SessionOptions } from '@/components/ui/SessionOptions';
import { Spinner } from '@/components/ui/Spinner';
import { ModuleOrderList } from '@/features/reports/ModuleOrderList';
import { ReportPreview } from '@/features/reports/ReportPreview';
import type {
    EvidenceLayout,
    ExportFormat,
    MatchedBug,
    OrderedModuleItem,
    Orientation,
    ReportFilterOptions,
    ReportFilters,
    ReportPreviewPayload,
    ReportType,
    SelectionMode,
} from '@/features/reports/types';
import {
    PRIORITY_LABELS,
    SEVERITY_LABELS,
    SEVERITY_STYLES,
    STATUS_LABELS,
    formatDate,
} from '@/utils/format';
import type { BugPriority, BugSeverity, BugStatus, UserPreferences } from '@/types';

interface LoadedReportConfig {
    source_report_code: string;
    source_report_name: string;
    report_title: string;
    report_description: string;
    report_type: ReportType;
    export_format: ExportFormat;
    filters: Partial<ReportFilters> & { application_id?: number | string | null; test_session_id?: number | string | null };
    module_order: number[];
    selection_mode: SelectionMode;
    selected_bug_ids: number[];
    options: Record<string, unknown>;
}

interface ReportBuilderIndexProps {
    filterOptions: ReportFilterOptions;
    defaults: Required<UserPreferences>;
    loadedConfig?: LoadedReportConfig | null;
}

const EMPTY_FILTERS: ReportFilters = {
    application_id: '',
    module_ids: [],
    test_session_id: '',
    platform: '',
    environment: '',
    app_version: '',
    build_number: '',
    date_from: '',
    date_to: '',
    severities: [],
    priorities: [],
    statuses: [],
    bug_code: '',
};

export default function ReportBuilderIndex({
    filterOptions,
    defaults,
    loadedConfig,
}: ReportBuilderIndexProps) {
    const initialOpts = loadedConfig?.options ?? {};
    const [filters, setFilters] = useState<ReportFilters>(() => {
        if (!loadedConfig?.filters) return EMPTY_FILTERS;
        const f = loadedConfig.filters;
        return {
            application_id: f.application_id ? String(f.application_id) : '',
            module_ids: Array.isArray(f.module_ids) ? f.module_ids.map(Number) : [],
            test_session_id: f.test_session_id ? String(f.test_session_id) : '',
            platform: (f.platform as string) || '',
            environment: (f.environment as string) || '',
            app_version: (f.app_version as string) || '',
            build_number: (f.build_number as string) || '',
            date_from: (f.date_from as string) || '',
            date_to: (f.date_to as string) || '',
            severities: Array.isArray(f.severities) ? f.severities : [],
            priorities: Array.isArray(f.priorities) ? f.priorities : [],
            statuses: Array.isArray(f.statuses) ? f.statuses : [],
            bug_code: (f.bug_code as string) || '',
        };
    });
    const [matchedBugs, setMatchedBugs] = useState<MatchedBug[]>([]);
    const [matching, setMatching] = useState(true);
    const [matchError, setMatchError] = useState<string | null>(null);

    const [selectionMode, setSelectionMode] = useState<SelectionMode>(
        loadedConfig?.selection_mode ?? 'all',
    );
    const [selectedBugIds, setSelectedBugIds] = useState<number[]>(
        loadedConfig?.selected_bug_ids ?? [],
    );
    const [moduleOrder, setModuleOrder] = useState<number[]>(loadedConfig?.module_order ?? []);

    const [reportTitle, setReportTitle] = useState(loadedConfig?.report_title ?? 'QA Bug Report');
    const [reportDescription, setReportDescription] = useState(
        loadedConfig?.report_description ?? '',
    );
    const [reportType, setReportType] = useState<ReportType>(
        loadedConfig?.report_type ?? 'individual',
    );
    const [exportFormat, setExportFormat] = useState<ExportFormat>(
        loadedConfig?.export_format ?? 'pdf',
    );

    const [includeSummary, setIncludeSummary] = useState<boolean>(
        initialOpts.include_summary !== undefined ? Boolean(initialOpts.include_summary) : true,
    );
    const [includeTestingInfo, setIncludeTestingInfo] = useState<boolean>(
        initialOpts.include_testing_info !== undefined
            ? Boolean(initialOpts.include_testing_info)
            : true,
    );
    const [includeBugDetails, setIncludeBugDetails] = useState<boolean>(
        initialOpts.include_bug_details !== undefined
            ? Boolean(initialOpts.include_bug_details)
            : true,
    );
    const [includeReproductionSteps, setIncludeReproductionSteps] = useState<boolean>(
        initialOpts.include_reproduction_steps !== undefined
            ? Boolean(initialOpts.include_reproduction_steps)
            : true,
    );
    const [includeInitialAnalysis, setIncludeInitialAnalysis] = useState<boolean>(
        initialOpts.include_initial_analysis !== undefined
            ? Boolean(initialOpts.include_initial_analysis)
            : true,
    );
    const [includeDeviceInfo, setIncludeDeviceInfo] = useState<boolean>(
        initialOpts.include_device_info !== undefined
            ? Boolean(initialOpts.include_device_info)
            : true,
    );
    const [includeEvidence, setIncludeEvidence] = useState<boolean>(
        initialOpts.include_evidence !== undefined ? Boolean(initialOpts.include_evidence) : true,
    );

    const [orientation, setOrientation] = useState<Orientation>(
        (initialOpts.orientation as Orientation) ?? 'portrait',
    );
    const [pageBreakPerModule, setPageBreakPerModule] = useState<boolean>(
        initialOpts.page_break_per_module !== undefined
            ? Boolean(initialOpts.page_break_per_module)
            : true,
    );
    const [pageBreakPerBug, setPageBreakPerBug] = useState<boolean>(
        initialOpts.page_break_per_bug !== undefined ? Boolean(initialOpts.page_break_per_bug) : false,
    );
    const [evidenceLayout, setEvidenceLayout] = useState<EvidenceLayout>(
        (initialOpts.evidence_layout as EvidenceLayout) ?? 'two_per_row',
    );
    const [headerText, setHeaderText] = useState(
        (initialOpts.header_text as string) ?? defaults.default_report_header,
    );
    const [footerText, setFooterText] = useState(
        (initialOpts.footer_text as string) ?? defaults.default_report_footer,
    );
    const [showPageNumber, setShowPageNumber] = useState<boolean>(
        initialOpts.show_page_number !== undefined ? Boolean(initialOpts.show_page_number) : true,
    );

    const [previewLoading, setPreviewLoading] = useState(false);
    const [exportLoading, setExportLoading] = useState(false);
    const [previewPayload, setPreviewPayload] = useState<ReportPreviewPayload | null>(null);
    const [previewError, setPreviewError] = useState<string | null>(null);
    const [savedReportCode, setSavedReportCode] = useState<string | null>(null);

    const availableApplications = useMemo(() => {
        if (filters.module_ids.length === 0) return filterOptions.applications;
        return filterOptions.applications.filter((a) =>
            filters.module_ids.includes(a.module_id),
        );
    }, [filterOptions.applications, filters.module_ids]);

    const availableSessions = useMemo(() => {
        if (filters.application_id) {
            return filterOptions.testSessions.filter(
                (s) => String(s.application_id) === filters.application_id,
            );
        }
        if (filters.module_ids.length > 0) {
            return filterOptions.testSessions.filter((s) =>
                filters.module_ids.includes(s.module_id),
            );
        }
        return filterOptions.testSessions;
    }, [filterOptions.testSessions, filters.module_ids, filters.application_id]);

    // Fetch matching bugs whenever filters change
    useEffect(() => {
        let active = true;
        const timer = window.setTimeout(async () => {
            setMatching(true);
            setMatchError(null);
            try {
                const { data } = await axios.post<{ bugs: MatchedBug[] }>('/report-builder/match', {
                    application_id: filters.application_id
                        ? Number(filters.application_id)
                        : null,
                    module_ids: filters.module_ids,
                    test_session_id: filters.test_session_id
                        ? Number(filters.test_session_id)
                        : null,
                    platform: filters.platform || null,
                    environment: filters.environment || null,
                    app_version: filters.app_version || null,
                    build_number: filters.build_number || null,
                    date_from: filters.date_from || null,
                    date_to: filters.date_to || null,
                    severities: filters.severities,
                    priorities: filters.priorities,
                    statuses: filters.statuses,
                    bug_code: filters.bug_code.trim() || null,
                });
                if (!active) return;
                setMatchedBugs(data.bugs);
            } catch {
                if (active) setMatchError('Gagal memuat daftar bug yang sesuai filter.');
            } finally {
                if (active) setMatching(false);
            }
        }, 250);

        return () => {
            active = false;
            window.clearTimeout(timer);
        };
    }, [filters]);

    // Effective bugs included in the report
    const includedBugs = useMemo(() => {
        if (selectionMode === 'all') return matchedBugs;
        const selectedSet = new Set(selectedBugIds);
        return matchedBugs.filter((b) => selectedSet.has(b.id));
    }, [matchedBugs, selectionMode, selectedBugIds]);

    const totalEvidences = useMemo(
        () => includedBugs.reduce((sum, b) => sum + (b.evidences_count || 0), 0),
        [includedBugs],
    );

    // Distinct modules ordered by moduleOrder
    const orderedModules = useMemo<OrderedModuleItem[]>(() => {
        const map = new Map<number, OrderedModuleItem>();
        for (const bug of includedBugs) {
            const existing = map.get(bug.module_id);
            if (existing) {
                existing.bug_count += 1;
            } else {
                map.set(bug.module_id, {
                    module_id: bug.module_id,
                    module_name: bug.module_name,
                    application_name: bug.application_name,
                    bug_count: 1,
                });
            }
        }
        const items = Array.from(map.values());
        const indexMap = new Map(moduleOrder.map((id, idx) => [id, idx]));
        items.sort((a, b) => {
            const pa = indexMap.get(a.module_id) ?? Number.MAX_SAFE_INTEGER;
            const pb = indexMap.get(b.module_id) ?? Number.MAX_SAFE_INTEGER;
            if (pa !== pb) return pa - pb;
            return a.module_name.localeCompare(b.module_name);
        });
        return items;
    }, [includedBugs, moduleOrder]);

    function toggleArrayValue<T extends string | number>(list: T[], value: T): T[] {
        return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
    }

    function handleResetFilters() {
        setFilters(EMPTY_FILTERS);
        setSelectedBugIds([]);
        setModuleOrder([]);
    }

    function toggleBugSelection(id: number) {
        setSelectedBugIds((prev) => toggleArrayValue(prev, id));
    }

    function selectAllMatched() {
        setSelectedBugIds(matchedBugs.map((b) => b.id));
    }

    function buildRequestPayload() {
        return {
            filters: {
                application_id: filters.application_id
                    ? Number(filters.application_id)
                    : null,
                module_ids: filters.module_ids,
                test_session_id: filters.test_session_id
                    ? Number(filters.test_session_id)
                    : null,
                platform: filters.platform || null,
                environment: filters.environment || null,
                app_version: filters.app_version || null,
                build_number: filters.build_number || null,
                date_from: filters.date_from || null,
                date_to: filters.date_to || null,
                severities: filters.severities,
                priorities: filters.priorities,
                statuses: filters.statuses,
                bug_code: filters.bug_code.trim() || null,
            },
            selection_mode: selectionMode,
            selected_bug_ids: selectionMode === 'selected' ? selectedBugIds : [],
            module_order: orderedModules.map((m) => m.module_id),
            report_title: reportTitle,
            report_description: reportDescription,
            report_type: reportType,
            export_format: exportFormat,
            include_summary: includeSummary,
            include_testing_info: includeTestingInfo,
            include_bug_details: includeBugDetails,
            include_reproduction_steps: includeReproductionSteps,
            include_initial_analysis: includeInitialAnalysis,
            include_device_info: includeDeviceInfo,
            include_evidence: includeEvidence,
            orientation,
            page_break_per_module: pageBreakPerModule,
            page_break_per_bug: pageBreakPerBug,
            evidence_layout: evidenceLayout,
            header_text: headerText,
            footer_text: footerText,
            show_page_number: showPageNumber,
        };
    }

    async function handleOpenPreview() {
        setPreviewLoading(true);
        setPreviewError(null);
        try {
            const { data } = await axios.post<{ preview: ReportPreviewPayload }>(
                '/report-builder/preview',
                buildRequestPayload(),
            );
            setPreviewPayload(data.preview);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch {
            setPreviewError('Gagal membuat preview laporan. Silakan coba lagi.');
        } finally {
            setPreviewLoading(false);
        }
    }

    async function handleExport() {
        setExportLoading(true);
        setPreviewError(null);
        setSavedReportCode(null);
        try {
            const response = await axios.post('/report-builder/export', buildRequestPayload(), {
                responseType: 'blob',
            });

            const disposition = response.headers['content-disposition'] as string | undefined;
            const reportCode = (response.headers['x-report-code'] as string | undefined) ?? null;
            let filename = `qa_bug_report.${exportFormat}`;
            if (disposition) {
                const match = disposition.match(/filename="?([^";]+)"?/i);
                if (match?.[1]) filename = match[1];
            }

            const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(blobUrl);

            if (reportCode) {
                setSavedReportCode(reportCode);
            }
        } catch {
            setPreviewError(
                `Gagal mengekspor laporan ${exportFormat.toUpperCase()}. Pastikan ada bug yang dipilih dan coba lagi.`,
            );
        } finally {
            setExportLoading(false);
        }
    }

    if (previewPayload) {
        return (
            <AppShell title="Report Builder — Preview">
                <Head title="Preview Laporan — Report Builder" />
                {savedReportCode && (
                    <div className="mb-4">
                        <Alert
                            variant="success"
                            message={`Laporan berhasil diunduh dan disimpan ke Report History sebagai snapshot ${savedReportCode}.`}
                            onDismiss={() => setSavedReportCode(null)}
                        />
                    </div>
                )}
                {previewError && (
                    <div className="mb-4">
                        <Alert
                            variant="error"
                            message={previewError}
                            onDismiss={() => setPreviewError(null)}
                        />
                    </div>
                )}
                <ReportPreview
                    payload={previewPayload}
                    exporting={exportLoading}
                    onBack={() => setPreviewPayload(null)}
                    onExport={() => void handleExport()}
                />
            </AppShell>
        );
    }

    return (
        <AppShell title="Report Builder">
            <Head title="Report Builder" />

            <div className="space-y-6">
                {loadedConfig && (
                    <Alert
                        variant="info"
                        message={`Konfigurasi dimuat dari snapshot ${loadedConfig.source_report_code} (${loadedConfig.source_report_name}). Ekspor baru akan menggunakan data bug terbaru dan membuat snapshot baru tanpa menimpa laporan lama.`}
                    />
                )}
                {savedReportCode && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
                        <span>
                            Laporan berhasil diunduh dan disimpan ke Report History sebagai{' '}
                            <strong className="font-mono">{savedReportCode}</strong>.
                        </span>
                        <Link
                            href="/report-history"
                            className="text-xs font-semibold underline hover:text-emerald-950"
                        >
                            Lihat Report History
                        </Link>
                    </div>
                )}
                {/* Summary Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
                    <div className="text-sm text-slate-600">
                        <span className="font-semibold text-slate-900 tabular-nums">
                            {includedBugs.length}
                        </span>{' '}
                        bug dipilih ·{' '}
                        <span className="font-medium text-slate-800 tabular-nums">
                            {orderedModules.length}
                        </span>{' '}
                        modul ·{' '}
                        <span className="font-medium text-slate-800 tabular-nums">
                            {totalEvidences}
                        </span>{' '}
                        evidence
                        {matching && (
                            <span className="ml-2 inline-flex items-center">
                                <Spinner className="h-3.5 w-3.5 text-slate-400" />
                            </span>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            disabled={previewLoading || exportLoading || includedBugs.length === 0}
                            onClick={() => void handleOpenPreview()}
                            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition hover:bg-slate-50 disabled:opacity-50"
                        >
                            {previewLoading ? (
                                <Spinner className="h-4 w-4 text-slate-600" />
                            ) : (
                                <Eye className="h-4 w-4" aria-hidden="true" />
                            )}
                            <span>Preview</span>
                        </button>
                        <button
                            type="button"
                            disabled={exportLoading || previewLoading || includedBugs.length === 0}
                            onClick={() => void handleExport()}
                            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-50"
                        >
                            {exportLoading ? (
                                <Spinner className="h-4 w-4 text-white" />
                            ) : (
                                <Download className="h-4 w-4" aria-hidden="true" />
                            )}
                            <span>
                                {exportLoading
                                    ? `Export ${exportFormat.toUpperCase()}...`
                                    : `Export ${exportFormat.toUpperCase()}`}
                            </span>
                        </button>
                    </div>
                </div>

                {previewError && <Alert variant="error" message={previewError} />}
                {matchError && <Alert variant="error" message={matchError} />}

                <div className="grid gap-6 xl:grid-cols-3">
                    {/* Left Column: Filters & Bug Selection */}
                    <div className="space-y-6 xl:col-span-2">
                        {/* A. Filters */}
                        <section className="rounded-xl border border-slate-200 bg-white p-5">
                            <div className="flex items-center justify-between gap-2">
                                <div>
                                    <h2 className="text-base font-semibold text-slate-900">
                                        1. Filter Data Bug
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        Seluruh filter dapat digunakan secara bersamaan.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleResetFilters}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                                >
                                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Reset</span>
                                </button>
                            </div>

                            {/* 1. Module First (multi-select chips) */}
                            <div className="mt-4 border-b border-slate-100 pb-4">
                                <p className="text-xs font-medium text-slate-600">
                                    1. Pilih Module terlebih dahulu (kosongkan untuk semua)
                                </p>
                                <div className="mt-1.5 flex flex-wrap gap-1.5">
                                    {filterOptions.modules.length === 0 ? (
                                        <span className="text-xs text-slate-400">
                                            Tidak ada modul tersedia.
                                        </span>
                                    ) : (
                                        filterOptions.modules.map((mod) => {
                                            const active = filters.module_ids.includes(mod.id);
                                            return (
                                                <button
                                                    key={mod.id}
                                                    type="button"
                                                    onClick={() =>
                                                        setFilters((prev) => ({
                                                            ...prev,
                                                            module_ids: toggleArrayValue(
                                                                prev.module_ids,
                                                                mod.id,
                                                            ),
                                                            application_id: '',
                                                            test_session_id: '',
                                                        }))
                                                    }
                                                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition ${
                                                        active
                                                            ? 'border-slate-900 bg-slate-900 text-white'
                                                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                                    }`}
                                                >
                                                    {mod.name}
                                                </button>
                                            );
                                        })
                                    )}
                                </div>
                            </div>

                            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                <div>
                                    <label className="block text-xs font-medium text-slate-600">
                                        2. Application
                                    </label>
                                    <select
                                        value={filters.application_id}
                                        onChange={(e) =>
                                            setFilters((prev) => ({
                                                ...prev,
                                                application_id: e.target.value,
                                                test_session_id: '',
                                            }))
                                        }
                                        className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm"
                                    >
                                        <option value="">Semua Aplikasi</option>
                                        {availableApplications.map((a) => (
                                            <option key={a.id} value={a.id}>
                                                {a.code ? `[${a.code}] ${a.name}` : a.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-slate-600">
                                        3. Test Session
                                    </label>
                                    <select
                                        value={filters.test_session_id}
                                        onChange={(e) =>
                                            setFilters((prev) => ({
                                                ...prev,
                                                test_session_id: e.target.value,
                                            }))
                                        }
                                        className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm"
                                    >
                                        <option value="">Semua Session</option>
                                        <SessionOptions
                                            sessions={availableSessions}
                                            modules={filterOptions.modules}
                                            applications={filterOptions.applications}
                                        />
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-slate-600">
                                        Bug ID
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="A-POSAPPFE26120001"
                                        value={filters.bug_code}
                                        onChange={(e) =>
                                            setFilters((prev) => ({
                                                ...prev,
                                                bug_code: e.target.value,
                                            }))
                                        }
                                        className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-sm"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-slate-600">
                                        Platform
                                    </label>
                                    <select
                                        value={filters.platform}
                                        onChange={(e) =>
                                            setFilters((prev) => ({
                                                ...prev,
                                                platform: e.target.value,
                                            }))
                                        }
                                        className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm"
                                    >
                                        <option value="">Semua Platform</option>
                                        <option value="website">Website</option>
                                        <option value="android">Android</option>
                                        <option value="ios">iOS</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-slate-600">
                                        Environment
                                    </label>
                                    <select
                                        value={filters.environment}
                                        onChange={(e) =>
                                            setFilters((prev) => ({
                                                ...prev,
                                                environment: e.target.value,
                                            }))
                                        }
                                        className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm"
                                    >
                                        <option value="">Semua Environment</option>
                                        <option value="pre_production">Pre-production</option>
                                        <option value="production">Production</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-slate-600">
                                        App Version
                                    </label>
                                    <select
                                        value={filters.app_version}
                                        onChange={(e) =>
                                            setFilters((prev) => ({
                                                ...prev,
                                                app_version: e.target.value,
                                            }))
                                        }
                                        className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm"
                                    >
                                        <option value="">Semua Versi</option>
                                        {filterOptions.appVersions.map((v) => (
                                            <option key={v} value={v}>
                                                {v}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-slate-600">
                                        Build Number
                                    </label>
                                    <select
                                        value={filters.build_number}
                                        onChange={(e) =>
                                            setFilters((prev) => ({
                                                ...prev,
                                                build_number: e.target.value,
                                            }))
                                        }
                                        className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm"
                                    >
                                        <option value="">Semua Build</option>
                                        {filterOptions.buildNumbers.map((b) => (
                                            <option key={b} value={b}>
                                                {b}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-slate-600">
                                        Tanggal Dari
                                    </label>
                                    <input
                                        type="date"
                                        value={filters.date_from}
                                        onChange={(e) =>
                                            setFilters((prev) => ({
                                                ...prev,
                                                date_from: e.target.value,
                                            }))
                                        }
                                        className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-medium text-slate-600">
                                        Tanggal Sampai
                                    </label>
                                    <input
                                        type="date"
                                        value={filters.date_to}
                                        onChange={(e) =>
                                            setFilters((prev) => ({
                                                ...prev,
                                                date_to: e.target.value,
                                            }))
                                        }
                                        className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm"
                                    />
                                </div>
                            </div>

                            {/* Multi-select chips: Severity, Priority, Status */}
                            <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                                <div className="grid gap-3 sm:grid-cols-3">
                                    <div>
                                        <p className="text-xs font-medium text-slate-600">Severity</p>
                                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                                            {(['critical', 'high', 'medium', 'low'] as BugSeverity[]).map(
                                                (sev) => {
                                                    const active = filters.severities.includes(sev);
                                                    return (
                                                        <button
                                                            key={sev}
                                                            type="button"
                                                            onClick={() =>
                                                                setFilters((prev) => ({
                                                                    ...prev,
                                                                    severities: toggleArrayValue(
                                                                        prev.severities,
                                                                        sev,
                                                                    ),
                                                                }))
                                                            }
                                                            className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition ${
                                                                active
                                                                    ? 'border-slate-900 bg-slate-900 text-white'
                                                                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                                            }`}
                                                        >
                                                            {SEVERITY_LABELS[sev]}
                                                        </button>
                                                    );
                                                },
                                            )}
                                        </div>
                                    </div>

                                    <div>
                                        <p className="text-xs font-medium text-slate-600">Priority</p>
                                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                                            {(['high', 'medium', 'low'] as BugPriority[]).map(
                                                (pri) => {
                                                    const active = filters.priorities.includes(pri);
                                                    return (
                                                        <button
                                                            key={pri}
                                                            type="button"
                                                            onClick={() =>
                                                                setFilters((prev) => ({
                                                                    ...prev,
                                                                    priorities: toggleArrayValue(
                                                                        prev.priorities,
                                                                        pri,
                                                                    ),
                                                                }))
                                                            }
                                                            className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition ${
                                                                active
                                                                    ? 'border-slate-900 bg-slate-900 text-white'
                                                                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                                            }`}
                                                        >
                                                            {PRIORITY_LABELS[pri]}
                                                        </button>
                                                    );
                                                },
                                            )}
                                        </div>
                                    </div>

                                    <div>
                                        <p className="text-xs font-medium text-slate-600">Status</p>
                                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                                            {(
                                                [
                                                    'open',
                                                    'in_progress',
                                                    'fixed',
                                                    'retest',
                                                    'closed',
                                                ] as BugStatus[]
                                            ).map((st) => {
                                                const active = filters.statuses.includes(st);
                                                return (
                                                    <button
                                                        key={st}
                                                        type="button"
                                                        onClick={() =>
                                                            setFilters((prev) => ({
                                                                ...prev,
                                                                statuses: toggleArrayValue(
                                                                    prev.statuses,
                                                                    st,
                                                                ),
                                                            }))
                                                        }
                                                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition ${
                                                            active
                                                                ? 'border-slate-900 bg-slate-900 text-white'
                                                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                                        }`}
                                                    >
                                                        {STATUS_LABELS[st]}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* B. Bug Selection */}
                        <section className="rounded-xl border border-slate-200 bg-white p-5">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h2 className="text-base font-semibold text-slate-900">
                                        2. Pemilihan Bug ({matchedBugs.length} cocok)
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        Pilih semua hasil filter atau centang bug satu per satu.
                                    </p>
                                </div>

                                <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs font-medium">
                                    <button
                                        type="button"
                                        onClick={() => setSelectionMode('all')}
                                        className={`rounded-md px-3 py-1 transition ${
                                            selectionMode === 'all'
                                                ? 'bg-white text-slate-900 shadow-xs'
                                                : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                    >
                                        All Matching
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSelectionMode('selected')}
                                        className={`rounded-md px-3 py-1 transition ${
                                            selectionMode === 'selected'
                                                ? 'bg-white text-slate-900 shadow-xs'
                                                : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                    >
                                        Selected Bugs
                                    </button>
                                </div>
                            </div>

                            {selectionMode === 'selected' && matchedBugs.length > 0 && (
                                <div className="mt-3 flex items-center gap-3 text-xs">
                                    <button
                                        type="button"
                                        onClick={selectAllMatched}
                                        className="font-medium text-brand-600 hover:underline"
                                    >
                                        Pilih semua hasil filter
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedBugIds([])}
                                        className="text-slate-500 hover:underline"
                                    >
                                        Kosongkan pilihan
                                    </button>
                                </div>
                            )}

                            <div className="mt-3 max-h-80 overflow-y-auto rounded-lg border border-slate-200">
                                {matchedBugs.length === 0 ? (
                                    <p className="px-4 py-8 text-center text-sm text-slate-500">
                                        {matching
                                            ? 'Mencari bug...'
                                            : 'Tidak ada bug yang sesuai filter.'}
                                    </p>
                                ) : (
                                    <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
                                        <thead className="sticky top-0 bg-slate-50 text-[11px] font-medium uppercase tracking-wide text-slate-500">
                                            <tr>
                                                {selectionMode === 'selected' && (
                                                    <th className="w-9 px-3 py-2" />
                                                )}
                                                <th className="px-3 py-2">Bug</th>
                                                <th className="px-3 py-2">Modul</th>
                                                <th className="px-3 py-2">Severity</th>
                                                <th className="px-3 py-2">Evidence</th>
                                                <th className="px-3 py-2">Tanggal</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {matchedBugs.map((bug) => {
                                                const checked =
                                                    selectionMode === 'all' ||
                                                    selectedBugIds.includes(bug.id);
                                                return (
                                                    <tr
                                                        key={bug.id}
                                                        className={
                                                            selectionMode === 'selected'
                                                                ? 'cursor-pointer hover:bg-slate-50'
                                                                : ''
                                                        }
                                                        onClick={() => {
                                                            if (selectionMode === 'selected') {
                                                                toggleBugSelection(bug.id);
                                                            }
                                                        }}
                                                    >
                                                        {selectionMode === 'selected' && (
                                                            <td className="px-3 py-2">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={checked}
                                                                    onChange={() =>
                                                                        toggleBugSelection(bug.id)
                                                                    }
                                                                    onClick={(e) =>
                                                                        e.stopPropagation()
                                                                    }
                                                                    className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600"
                                                                />
                                                            </td>
                                                        )}
                                                        <td className="px-3 py-2">
                                                            <span className="font-mono font-medium text-slate-700">
                                                                {bug.bug_code}
                                                            </span>
                                                            <p className="line-clamp-1 text-slate-900">
                                                                {bug.title}
                                                            </p>
                                                        </td>
                                                        <td className="px-3 py-2 text-slate-600">
                                                            {bug.module_name}
                                                        </td>
                                                        <td className="px-3 py-2">
                                                            <span
                                                                className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${SEVERITY_STYLES[bug.severity]}`}
                                                            >
                                                                {SEVERITY_LABELS[bug.severity]}
                                                            </span>
                                                        </td>
                                                        <td className="px-3 py-2 tabular-nums text-slate-600">
                                                            {bug.evidences_count}
                                                        </td>
                                                        <td className="whitespace-nowrap px-3 py-2 text-slate-500">
                                                            {formatDate(bug.discovered_date)}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </section>
                    </div>

                    {/* Right Column: Options & Module Order */}
                    <div className="space-y-6">
                        {/* C. Report Type & Format */}
                        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
                            <h2 className="text-base font-semibold text-slate-900">
                                3. Tipe &amp; Format Laporan
                            </h2>

                            <div>
                                <label className="block text-xs font-medium text-slate-600">
                                    Report Title
                                </label>
                                <input
                                    type="text"
                                    value={reportTitle}
                                    onChange={(e) => setReportTitle(e.target.value)}
                                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-slate-600">
                                    Description (opsional)
                                </label>
                                <textarea
                                    rows={2}
                                    value={reportDescription}
                                    onChange={(e) => setReportDescription(e.target.value)}
                                    placeholder="Catatan pengantar laporan..."
                                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                                />
                            </div>

                            <div>
                                <p className="text-xs font-medium text-slate-600">Report Type</p>
                                <div className="mt-1.5 grid grid-cols-2 gap-2 text-xs">
                                    <button
                                        type="button"
                                        onClick={() => setReportType('summary')}
                                        className={`rounded-lg border px-3 py-2 text-left transition ${
                                            reportType === 'summary'
                                                ? 'border-slate-900 bg-slate-900 text-white'
                                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                        }`}
                                    >
                                        <p className="font-semibold">Summary</p>
                                        <p className="mt-0.5 text-[10px] opacity-80">
                                            Ringkasan tabel
                                        </p>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setReportType('individual')}
                                        className={`rounded-lg border px-3 py-2 text-left transition ${
                                            reportType === 'individual'
                                                ? 'border-slate-900 bg-slate-900 text-white'
                                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                        }`}
                                    >
                                        <p className="font-semibold">Individual</p>
                                        <p className="mt-0.5 text-[10px] opacity-80">
                                            Detail tiap bug
                                        </p>
                                    </button>
                                </div>
                            </div>

                            <div>
                                <p className="text-xs font-medium text-slate-600">Export Format</p>
                                <div className="mt-1.5 grid grid-cols-3 gap-2 text-xs font-medium">
                                    {(
                                        [
                                            { id: 'pdf', label: 'PDF', icon: FileText },
                                            { id: 'docx', label: 'DOCX', icon: FileText },
                                            { id: 'xlsx', label: 'XLSX', icon: FileSpreadsheet },
                                        ] as const
                                    ).map((fmt) => {
                                        const Icon = fmt.icon;
                                        const active = exportFormat === fmt.id;
                                        return (
                                            <button
                                                key={fmt.id}
                                                type="button"
                                                onClick={() => setExportFormat(fmt.id)}
                                                className={`inline-flex flex-col items-center justify-center gap-1 rounded-lg border py-2.5 transition ${
                                                    active
                                                        ? 'border-slate-900 bg-slate-900 text-white'
                                                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                                }`}
                                            >
                                                <Icon className="h-4 w-4" aria-hidden="true" />
                                                <span>{fmt.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </section>

                        {/* D. Content Options */}
                        <section className="rounded-xl border border-slate-200 bg-white p-5">
                            <h2 className="text-base font-semibold text-slate-900">
                                4. Konten Laporan
                            </h2>
                            <div className="mt-3 space-y-2.5 text-sm text-slate-700">
                                {[
                                    ['Include Summary', includeSummary, setIncludeSummary],
                                    [
                                        'Include Testing Information',
                                        includeTestingInfo,
                                        setIncludeTestingInfo,
                                    ],
                                    ['Include Bug Details', includeBugDetails, setIncludeBugDetails],
                                    [
                                        'Include Reproduction Steps',
                                        includeReproductionSteps,
                                        setIncludeReproductionSteps,
                                    ],
                                    [
                                        'Include Initial Bug Analysis',
                                        includeInitialAnalysis,
                                        setIncludeInitialAnalysis,
                                    ],
                                    [
                                        'Include Device & Browser Info',
                                        includeDeviceInfo,
                                        setIncludeDeviceInfo,
                                    ],
                                    ['Include Evidence', includeEvidence, setIncludeEvidence],
                                ].map(([label, checked, setter]) => (
                                    <label
                                        key={label as string}
                                        className="flex cursor-pointer items-center gap-2.5 text-xs"
                                    >
                                        <input
                                            type="checkbox"
                                            checked={checked as boolean}
                                            onChange={(e) =>
                                                (setter as (v: boolean) => void)(e.target.checked)
                                            }
                                            className="h-4 w-4 rounded border-slate-300 text-brand-600"
                                        />
                                        <span>{label as string}</span>
                                    </label>
                                ))}
                            </div>
                        </section>

                        {/* E. Layout Options */}
                        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
                            <h2 className="text-base font-semibold text-slate-900">
                                5. Layout Dokumen
                            </h2>

                            <div className="grid grid-cols-2 gap-2 text-xs">
                                <div>
                                    <label className="block font-medium text-slate-600">
                                        Orientasi
                                    </label>
                                    <select
                                        value={orientation}
                                        onChange={(e) =>
                                            setOrientation(e.target.value as Orientation)
                                        }
                                        className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                                    >
                                        <option value="portrait">Portrait</option>
                                        <option value="landscape">Landscape</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-medium text-slate-600">
                                        Evidence Layout
                                    </label>
                                    <select
                                        value={evidenceLayout}
                                        onChange={(e) =>
                                            setEvidenceLayout(e.target.value as EvidenceLayout)
                                        }
                                        className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                                    >
                                        <option value="two_per_row">2 per baris</option>
                                        <option value="one_per_row">1 per baris (Besar)</option>
                                    </select>
                                </div>
                            </div>

                            <div className="space-y-2 pt-1 text-xs text-slate-700">
                                <label className="flex cursor-pointer items-center gap-2">
                                    <input
                                        type="checkbox"
                                        checked={pageBreakPerModule}
                                        onChange={(e) => setPageBreakPerModule(e.target.checked)}
                                        className="h-4 w-4 rounded border-slate-300 text-brand-600"
                                    />
                                    <span>Page Break Per Module</span>
                                </label>
                                <label className="flex cursor-pointer items-center gap-2">
                                    <input
                                        type="checkbox"
                                        checked={pageBreakPerBug}
                                        onChange={(e) => setPageBreakPerBug(e.target.checked)}
                                        className="h-4 w-4 rounded border-slate-300 text-brand-600"
                                    />
                                    <span>Page Break Per Bug</span>
                                </label>
                                <label className="flex cursor-pointer items-center gap-2">
                                    <input
                                        type="checkbox"
                                        checked={showPageNumber}
                                        onChange={(e) => setShowPageNumber(e.target.checked)}
                                        className="h-4 w-4 rounded border-slate-300 text-brand-600"
                                    />
                                    <span>Tampilkan Nomor Halaman</span>
                                </label>
                            </div>

                            <div className="space-y-2 pt-1">
                                <div>
                                    <label className="block text-xs font-medium text-slate-600">
                                        Header Text
                                    </label>
                                    <input
                                        type="text"
                                        value={headerText}
                                        onChange={(e) => setHeaderText(e.target.value)}
                                        className="mt-1 block w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-600">
                                        Footer Text
                                    </label>
                                    <input
                                        type="text"
                                        value={footerText}
                                        onChange={(e) => setFooterText(e.target.value)}
                                        className="mt-1 block w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                                    />
                                </div>
                            </div>
                        </section>

                        {/* F. Module Ordering */}
                        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
                            <div>
                                <h2 className="text-base font-semibold text-slate-900">
                                    6. Urutan Modul
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Geser (drag &amp; drop) untuk menentukan urutan modul di dalam
                                    laporan.
                                </p>
                            </div>
                            <ModuleOrderList
                                modules={orderedModules}
                                onChange={setModuleOrder}
                            />
                        </section>
                    </div>
                </div>
            </div>
        </AppShell>
    );
}
