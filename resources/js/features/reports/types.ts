import type {
    ApplicationOption,
    BugPriority,
    BugReportItem,
    BugSeverity,
    BugStatus,
    Environment,
    ModuleOption,
    Platform,
    TestSessionItem,
    TestSessionOption,
} from '@/types';

export type ReportType = 'summary' | 'individual';
export type ExportFormat = 'pdf' | 'docx' | 'xlsx';
export type Orientation = 'portrait' | 'landscape';
export type EvidenceLayout = 'one_per_row' | 'two_per_row';
export type SelectionMode = 'all' | 'selected';

export interface ReportFilterOptions {
    applications: ApplicationOption[];
    modules: ModuleOption[];
    testSessions: TestSessionOption[];
    appVersions: string[];
    buildNumbers: string[];
}

export interface ReportFilters {
    application_id: string;
    module_ids: number[];
    test_session_id: string;
    platform: string;
    environment: string;
    app_version: string;
    build_number: string;
    date_from: string;
    date_to: string;
    severities: BugSeverity[];
    priorities: BugPriority[];
    statuses: BugStatus[];
    bug_code: string;
}

export interface MatchedBug {
    id: number;
    bug_code: string;
    title: string;
    application_id: number;
    application_name: string;
    module_id: number;
    module_name: string;
    session_code: string;
    platform: Platform;
    environment: Environment;
    severity: BugSeverity;
    priority: BugPriority;
    status: BugStatus;
    discovered_date: string;
    steps_count: number;
    evidences_count: number;
}

export interface OrderedModuleItem {
    module_id: number;
    module_name: string;
    application_name: string;
    bug_count: number;
}

export interface PreviewEvidenceFlat {
    id: number;
    bug_report_id: number;
    bug_code: string;
    bug_title: string;
    image_number: string;
    title: string;
    caption: string | null;
    image_url: string;
    width: number;
    height: number;
    stored_format: string;
}

export interface ReportPreviewPayload {
    meta: {
        report_title: string;
        report_description: string;
        report_type: ReportType;
        export_format: ExportFormat;
        generated_at: string;
        applications: string[];
        date_min: string | null;
        date_max: string | null;
    };
    options: {
        include_summary: boolean;
        include_testing_info: boolean;
        include_bug_details: boolean;
        include_reproduction_steps: boolean;
        include_initial_analysis: boolean;
        include_device_info: boolean;
        include_evidence: boolean;
        orientation: Orientation;
        page_break_per_module: boolean;
        page_break_per_bug: boolean;
        evidence_layout: EvidenceLayout;
        header_text: string;
        footer_text: string;
        show_page_number: boolean;
    };
    summary: {
        total_bugs: number;
        total_modules: number;
        total_sessions: number;
        total_evidences: number;
        by_severity: Record<BugSeverity, number>;
        by_priority: Record<BugPriority, number>;
        by_status: Record<BugStatus, number>;
        by_module: OrderedModuleItem[];
    };
    testing_sessions: TestSessionItem[];
    modules_grouped: Array<{
        module_id: number;
        module_name: string;
        application_name: string;
        bug_count: number;
        bugs: BugReportItem[];
    }>;
    bugs: BugReportItem[];
    evidences: PreviewEvidenceFlat[];
}
