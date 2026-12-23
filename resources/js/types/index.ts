export interface BugCodeFormat {
    initial: string;
    platform_codes: Record<Platform, string>;
    area_codes: Record<SuspectedArea, string>;
    digits: number;
}

export interface UserPreferences {
    default_report_header?: string;
    default_report_footer?: string;
    max_upload_size_mb?: number;
    webp_quality?: number;
    max_image_dimension?: number;
    bug_code_format?: BugCodeFormat;
}

export interface User {
    id: number;
    name: string;
    email: string;
    preferences: UserPreferences | null;
    created_at: string | null;
    updated_at: string | null;
}

export interface SharedPageProps {
    auth: {
        user: User | null;
    };
    flash: {
        success?: string | null;
        error?: string | null;
    };
    [key: string]: unknown;
}

export type Platform = 'website' | 'android' | 'ios';
export type Environment = 'production' | 'pre_production';
export type BugSeverity = 'critical' | 'high' | 'medium' | 'low';
export type BugPriority = 'high' | 'medium' | 'low';
export type BugStatus = 'open' | 'in_progress' | 'fixed' | 'retest' | 'closed';
export type SuspectedArea =
    | 'frontend'
    | 'backend'
    | 'database'
    | 'api_integration'
    | 'infrastructure'
    | 'unknown';

export interface BugStepItem {
    id?: number;
    bug_report_id?: number;
    step_number: number;
    instruction: string;
}

export interface BugEvidenceItem {
    id: number;
    bug_report_id: number;
    title: string;
    caption: string | null;
    original_file_name: string;
    original_format: string;
    stored_format: string;
    mime_type: string;
    original_size: number;
    compressed_size: number;
    width: number;
    height: number;
    sort_order: number;
    optimization_status: 'pending' | 'completed' | 'skipped' | 'failed';
    image_url: string;
    image_number: string;
    created_at: string;
    updated_at: string;
}

export interface StorageUsage {
    file_count: number;
    total_bytes: number;
    disk_free_bytes: number | null;
}

export interface QaReportItem {
    id: number;
    generated_by: number;
    report_code: string;
    report_name: string;
    report_type: 'summary' | 'individual';
    export_format: 'pdf' | 'docx' | 'xlsx';
    generated_at: string;
    filter_config: Record<string, unknown> | null;
    selected_modules: Array<{
        module_id: number;
        module_name: string;
        application_name: string;
        bug_count: number;
    }> | null;
    selected_bug_ids: Array<{
        id: number;
        bug_code: string;
        title: string;
    }> | null;
    report_options: Record<string, unknown> | null;
    snapshot_summary: {
        total_bugs: number;
        total_modules: number;
        total_sessions: number;
        total_evidences: number;
        applications: string[];
        date_min: string | null;
        date_max: string | null;
        by_severity: Record<string, number>;
        by_priority: Record<string, number>;
        by_status: Record<string, number>;
        bug_codes: string[];
    } | null;
    original_file_name: string;
    file_size: number;
    generator?: {
        id: number;
        name: string;
        email: string;
    };
    created_at: string;
    updated_at: string;
}

export interface ModuleOption {
    id: number;
    code?: string | null;
    name: string;
}

export interface TestSessionOption {
    id: number;
    module_id: number;
    application_id: number | null;
    session_code: string;
    name: string;
    testing_date?: string;
    platform?: Platform;
    environment?: Environment;
    app_version?: string | null;
    build_number?: string | null;
    release_version?: string | null;
    build_version?: string | null;
    module?: ModuleOption;
    application?: ApplicationOption | null;
}

export interface BugReportItem {
    id: number;
    bug_code: string;
    reporter_initial?: string | null;
    application_id: number | null;
    test_session_id: number;
    module_id: number;
    discovered_date: string;
    platform: Platform;
    environment: Environment;
    app_version: string | null;
    build_number: string | null;
    release_version: string | null;
    build_version: string | null;
    is_context_overridden: boolean;
    title: string;
    description: string;
    preconditions: string | null;
    expected_result: string;
    actual_result: string;
    suspected_area: SuspectedArea | null;
    suspected_cause: string | null;
    severity: BugSeverity;
    priority: BugPriority;
    status: BugStatus;
    device_name: string | null;
    os_name: string | null;
    os_version: string | null;
    browser_name: string | null;
    browser_version: string | null;
    steps_count?: number;
    evidences_count?: number;
    application?: ApplicationOption | null;
    module?: ModuleOption;
    test_session?: TestSessionOption;
    steps?: BugStepItem[];
    evidences?: BugEvidenceItem[];
    created_at: string;
    updated_at: string;
}

export interface ApplicationOption {
    id: number;
    module_id: number;
    name: string;
    code: string | null;
}

export interface TestSessionItem {
    id: number;
    module_id: number;
    application_id: number | null;
    session_code: string;
    name: string;
    testing_date: string;
    platform: Platform;
    environment: Environment;
    app_version: string | null;
    build_number: string | null;
    release_version: string | null;
    build_version: string | null;
    start_time: string | null;
    end_time: string | null;
    notes: string | null;
    bugs_count?: number;
    bug_reports_count?: number;
    module?: ModuleOption;
    application?: (ApplicationOption & { website_url?: string | null }) | null;
    created_at: string;
    updated_at: string;
}

export interface SessionBugRow {
    id: number;
    bug_code: string;
    title: string;
    severity: string;
    priority: string;
    status: string;
    discovered_date: string;
    module_name: string | null;
}

export interface ModuleItem {
    id: number;
    code: string | null;
    name: string;
    description: string | null;
    notes: string | null;
    applications_count?: number;
    bug_reports_count?: number;
    applications?: ApplicationItem[];
    created_at: string;
    updated_at: string;
}

export interface ApplicationItem {
    id: number;
    module_id: number;
    code: string | null;
    name: string;
    description: string | null;
    website_url: string | null;
    notes: string | null;
    test_sessions_count?: number;
    bug_reports_count?: number;
    module?: ModuleOption;
    test_sessions?: TestSessionItem[];
    created_at: string;
    updated_at: string;
}

export interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

export interface Paginated<T> {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
    links: PaginationLink[];
}

export interface DashboardSummary {
    database_name: string;
    counts: {
        applications: number;
        modules: number;
        test_sessions: number;
        bug_reports: number;
        reports: number;
    };
    severity_breakdown: Record<'critical' | 'high' | 'medium' | 'low', number>;
    status_breakdown: Record<'open' | 'in_progress' | 'fixed' | 'retest' | 'closed', number>;
    application_breakdown: Array<{
        id: number;
        name: string;
        code: string | null;
        total: number;
    }>;
    recent_bugs: Array<{
        id: number;
        bug_code: string;
        title: string;
        severity: string;
        status: string;
        discovered_date: string;
    }>;
    recent_reports: Array<{
        id: number;
        report_code: string;
        report_name: string;
        export_format: string;
        generated_at: string;
    }>;
}

export interface SystemInfo {
    database_name: string;
    database_connected: boolean;
    php_version: string;
    laravel_version: string;
}
