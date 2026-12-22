import type {
    BugPriority,
    BugSeverity,
    BugStatus,
    Environment,
    Platform,
    SuspectedArea,
} from '@/types';

export const PLATFORM_LABELS: Record<Platform, string> = {
    website: 'Website',
    android: 'Android',
    ios: 'iOS',
};

export const PLATFORM_STYLES: Record<Platform, string> = {
    website: 'border-blue-200 bg-blue-50 text-blue-700',
    android: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    ios: 'border-slate-300 bg-slate-100 text-slate-700',
};

export const ENVIRONMENT_LABELS: Record<Environment, string> = {
    production: 'Production',
    pre_production: 'Pre-production',
};

export const ENVIRONMENT_STYLES: Record<Environment, string> = {
    production: 'border-rose-200 bg-rose-50 text-rose-700',
    pre_production: 'border-amber-200 bg-amber-50 text-amber-700',
};

export const SEVERITY_LABELS: Record<BugSeverity, string> = {
    critical: 'Critical',
    high: 'High',
    medium: 'Medium',
    low: 'Low',
};

export const SEVERITY_STYLES: Record<BugSeverity, string> = {
    critical: 'border-red-300 bg-red-50 text-red-700',
    high: 'border-orange-200 bg-orange-50 text-orange-700',
    medium: 'border-amber-200 bg-amber-50 text-amber-700',
    low: 'border-slate-200 bg-slate-50 text-slate-600',
};

export const PRIORITY_LABELS: Record<BugPriority, string> = {
    high: 'High',
    medium: 'Medium',
    low: 'Low',
};

export const PRIORITY_STYLES: Record<BugPriority, string> = {
    high: 'border-rose-200 bg-rose-50 text-rose-700',
    medium: 'border-blue-200 bg-blue-50 text-blue-700',
    low: 'border-slate-200 bg-slate-50 text-slate-600',
};

export const STATUS_LABELS: Record<BugStatus, string> = {
    open: 'Open',
    in_progress: 'In Progress',
    fixed: 'Fixed',
    retest: 'Retest',
    closed: 'Closed',
};

export const STATUS_STYLES: Record<BugStatus, string> = {
    open: 'border-slate-300 bg-white text-slate-700',
    in_progress: 'border-blue-200 bg-blue-50 text-blue-700',
    fixed: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    retest: 'border-violet-200 bg-violet-50 text-violet-700',
    closed: 'border-slate-200 bg-slate-100 text-slate-500',
};

export const SUSPECTED_AREA_LABELS: Record<SuspectedArea, string> = {
    frontend: 'Frontend',
    backend: 'Backend',
    database: 'Database',
    api_integration: 'API / Integration',
    infrastructure: 'Infrastructure / Server',
    unknown: 'Unknown',
};

export function formatTime(time: string | null | undefined): string {
    if (!time) return '-';
    return time.length >= 5 ? time.slice(0, 5) : time;
}

export function formatDateTime(iso: string | null | undefined): string {
    if (!iso) return '-';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    }).format(date);
}

export function formatDate(iso: string | null | undefined): string {
    if (!iso) return '-';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    }).format(date);
}

export function formatBytes(bytes: number | null | undefined): string {
    if (bytes === null || bytes === undefined || Number.isNaN(bytes)) return '-';
    if (bytes === 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    const value = bytes / Math.pow(1024, i);
    return `${value >= 10 || i === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[i]}`;
}

export function formatCompressionDelta(originalSize: number, compressedSize: number): string {
    if (originalSize <= 0) return '0%';
    const diff = ((originalSize - compressedSize) / originalSize) * 100;
    if (diff > 0.5) return `−${Math.round(diff)}%`;
    if (diff < -0.5) return `+${Math.round(Math.abs(diff))}%`;
    return '0%';
}
