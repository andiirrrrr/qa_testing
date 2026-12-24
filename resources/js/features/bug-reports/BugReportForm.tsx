import { useMemo, useState, type FormEvent } from 'react';
import { Link, useForm } from '@inertiajs/react';
import { Info } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';
import { SessionOptions } from '@/components/ui/SessionOptions';
import {
    BugStepBuilder,
    createStepUid,
    type EditableStep,
} from '@/features/bug-reports/BugStepBuilder';
import {
    ENVIRONMENT_LABELS,
    PLATFORM_LABELS,
    formatDate,
} from '@/utils/format';
import type {
    ApplicationOption,
    BugCodeFormat,
    BugPriority,
    BugReportItem,
    BugSeverity,
    BugStatus,
    Environment,
    ModuleOption,
    Platform,
    SuspectedArea,
    TestSessionOption,
} from '@/types';

interface BugReportFormProps {
    bugReport?: BugReportItem;
    modules: ModuleOption[];
    applications: ApplicationOption[];
    testSessions: TestSessionOption[];
    defaultModuleId?: number | null;
    defaultApplicationId?: number | null;
    defaultTestSessionId?: number | null;
    defaultBugCodeFormat?: BugCodeFormat;
    cancelHref: string;
}

function todayIso(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

/** Application choice for sessions without an application; `''` means nothing is chosen yet. */
const WEBSITE = 'website';

function applicationChoice(applicationId: number | null): string {
    return applicationId ? String(applicationId) : WEBSITE;
}

function sessionsFor(
    sessions: TestSessionOption[],
    moduleId: string,
    applicationId: string,
): TestSessionOption[] {
    return sessions.filter(
        (s) =>
            String(s.module_id) === moduleId &&
            applicationChoice(s.application_id) === applicationId,
    );
}

export function BugReportForm({
    bugReport,
    modules,
    applications,
    testSessions,
    defaultModuleId,
    defaultApplicationId,
    defaultTestSessionId,
    defaultBugCodeFormat,
    cancelHref,
}: BugReportFormProps) {
    const isEditing = bugReport !== undefined;

    const initialModuleId = bugReport
        ? String(bugReport.module_id)
        : defaultModuleId
          ? String(defaultModuleId)
          : modules[0]
            ? String(modules[0].id)
            : '';

    const initialAppsInModule = applications.filter(
        (a) => String(a.module_id) === initialModuleId,
    );
    const initialDefaultSession = testSessions.find((s) => s.id === defaultTestSessionId);
    const initialApplicationId = bugReport
        ? applicationChoice(bugReport.application_id)
        : defaultApplicationId &&
            initialAppsInModule.some((a) => a.id === defaultApplicationId)
          ? String(defaultApplicationId)
          : initialDefaultSession
            ? applicationChoice(initialDefaultSession.application_id)
            : '';

    const initialSessionsInScope = sessionsFor(
        testSessions,
        initialModuleId,
        initialApplicationId,
    );
    const initialSessionId = bugReport
        ? String(bugReport.test_session_id)
        : defaultTestSessionId &&
            initialSessionsInScope.some((s) => s.id === defaultTestSessionId)
          ? String(defaultTestSessionId)
          : initialSessionsInScope[0]
            ? String(initialSessionsInScope[0].id)
            : '';

    const initialSession = testSessions.find((s) => String(s.id) === initialSessionId);

    const [steps, setSteps] = useState<EditableStep[]>(() => {
        if (bugReport?.steps && bugReport.steps.length > 0) {
            return bugReport.steps.map((s) => ({
                uid: createStepUid(),
                instruction: s.instruction,
            }));
        }
        return [
            { uid: createStepUid(), instruction: '' },
            { uid: createStepUid(), instruction: '' },
        ];
    });

    const { data, setData, post, put, processing, errors, transform } = useForm<{
        reporter_initial: string;
        module_id: string;
        application_id: string;
        test_session_id: string;
        discovered_date: string;
        is_context_overridden: boolean;
        platform: Platform;
        environment: Environment;
        app_version: string;
        build_number: string;
        release_version: string;
        build_version: string;
        title: string;
        description: string;
        preconditions: string;
        expected_result: string;
        actual_result: string;
        suspected_area: SuspectedArea | '';
        suspected_cause: string;
        severity: BugSeverity;
        priority: BugPriority;
        status: BugStatus;
        device_name: string;
        os_name: string;
        os_version: string;
        browser_name: string;
        browser_version: string;
        steps: Array<{ instruction: string }>;
    }>({
        reporter_initial: bugReport?.reporter_initial ?? defaultBugCodeFormat?.initial ?? 'A',
        module_id: initialModuleId,
        application_id: initialApplicationId,
        test_session_id: initialSessionId,
        discovered_date: bugReport?.discovered_date ?? initialSession?.testing_date ?? todayIso(),
        is_context_overridden: bugReport?.is_context_overridden ?? false,
        platform: bugReport?.platform ?? initialSession?.platform ?? 'website',
        environment: bugReport?.environment ?? initialSession?.environment ?? 'pre_production',
        app_version: bugReport?.app_version ?? initialSession?.app_version ?? '',
        build_number: bugReport?.build_number ?? initialSession?.build_number ?? '',
        release_version: bugReport?.release_version ?? initialSession?.release_version ?? '',
        build_version: bugReport?.build_version ?? initialSession?.build_version ?? '',
        title: bugReport?.title ?? '',
        description: bugReport?.description ?? '',
        preconditions: bugReport?.preconditions ?? '',
        expected_result: bugReport?.expected_result ?? '',
        actual_result: bugReport?.actual_result ?? '',
        suspected_area: bugReport?.suspected_area ?? '',
        suspected_cause: bugReport?.suspected_cause ?? '',
        severity: bugReport?.severity ?? 'medium',
        priority: bugReport?.priority ?? 'medium',
        status: bugReport?.status ?? 'open',
        device_name: bugReport?.device_name ?? '',
        os_name: bugReport?.os_name ?? '',
        os_version: bugReport?.os_version ?? '',
        browser_name: bugReport?.browser_name ?? '',
        browser_version: bugReport?.browser_version ?? '',
        steps: [],
    });

    const availableApplications = useMemo(() => {
        if (!data.module_id) return [];
        return applications.filter((a) => String(a.module_id) === data.module_id);
    }, [applications, data.module_id]);

    const availableSessions = useMemo(
        () => sessionsFor(testSessions, data.module_id, data.application_id),
        [testSessions, data.module_id, data.application_id],
    );

    const selectedSession = useMemo(
        () => testSessions.find((s) => String(s.id) === data.test_session_id) ?? null,
        [testSessions, data.test_session_id],
    );

    function applySessionContext(
        prev: typeof data,
        nextSession: TestSessionOption | undefined,
    ) {
        return {
            platform:
                !prev.is_context_overridden && nextSession?.platform
                    ? nextSession.platform
                    : prev.platform,
            environment:
                !prev.is_context_overridden && nextSession?.environment
                    ? nextSession.environment
                    : prev.environment,
            app_version: !prev.is_context_overridden
                ? (nextSession?.app_version ?? '')
                : prev.app_version,
            build_number: !prev.is_context_overridden
                ? (nextSession?.build_number ?? '')
                : prev.build_number,
            release_version: !prev.is_context_overridden
                ? (nextSession?.release_version ?? '')
                : prev.release_version,
            build_version: !prev.is_context_overridden
                ? (nextSession?.build_version ?? '')
                : prev.build_version,
        };
    }

    function handleModuleChange(newModuleId: string) {
        setData((prev) => ({
            ...prev,
            module_id: newModuleId,
            application_id: '',
            test_session_id: '',
        }));
    }

    function handleApplicationChange(newAppId: string) {
        const firstSession = sessionsFor(testSessions, data.module_id, newAppId)[0];

        setData((prev) => ({
            ...prev,
            application_id: newAppId,
            test_session_id: firstSession ? String(firstSession.id) : '',
            ...applySessionContext(prev, firstSession),
        }));
    }

    function handleSessionChange(newSessionId: string) {
        const nextSession = testSessions.find((s) => String(s.id) === newSessionId);

        setData((prev) => ({
            ...prev,
            test_session_id: newSessionId,
            application_id: nextSession
                ? applicationChoice(nextSession.application_id)
                : prev.application_id,
            ...applySessionContext(prev, nextSession),
        }));
    }

    function handleOverrideToggle(checked: boolean) {
        setData((prev) => ({
            ...prev,
            is_context_overridden: checked,
            platform: checked
                ? prev.platform
                : (selectedSession?.platform ?? prev.platform),
            environment: checked
                ? prev.environment
                : (selectedSession?.environment ?? prev.environment),
            app_version: checked
                ? prev.app_version
                : (selectedSession?.app_version ?? ''),
            build_number: checked
                ? prev.build_number
                : (selectedSession?.build_number ?? ''),
            release_version: checked
                ? prev.release_version
                : (selectedSession?.release_version ?? ''),
            build_version: checked
                ? prev.build_version
                : (selectedSession?.build_version ?? ''),
        }));
    }

    function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        transform((formData) => ({
            ...formData,
            application_id: formData.application_id === WEBSITE ? '' : formData.application_id,
            steps: steps
                .map((s) => ({ instruction: s.instruction.trim() }))
                .filter((s) => s.instruction !== ''),
        }));

        if (isEditing && bugReport) {
            put(`/bug-reports/${bugReport.id}`, { preserveScroll: true });
        } else {
            post('/bug-reports', { preserveScroll: true });
        }
    }

    const effectivePlatform = data.is_context_overridden
        ? data.platform
        : (selectedSession?.platform ?? data.platform);

    return (
        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
            {/* A. Basic Information & Context */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                <h2 className="text-base font-semibold text-slate-900">A. Informasi Dasar</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                    Pilih Modul terlebih dahulu → lalu Aplikasi → lalu Test Session untuk mewarisi
                    platform, environment, dan versi.
                </p>

                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                        <label
                            htmlFor="bug-module"
                            className="block text-sm font-medium text-slate-700"
                        >
                            Modul <span className="text-red-500">*</span>
                        </label>
                        <select
                            id="bug-module"
                            value={data.module_id}
                            onChange={(e) => handleModuleChange(e.target.value)}
                            className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                                errors.module_id
                                    ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                    : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
                            }`}
                        >
                            <option value="">Pilih modul...</option>
                            {modules.map((mod) => (
                                <option key={mod.id} value={mod.id}>
                                    {mod.name}
                                </option>
                            ))}
                        </select>
                        {errors.module_id && (
                            <p className="mt-1 text-xs text-red-600">{errors.module_id}</p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="bug-application"
                            className="block text-sm font-medium text-slate-700"
                        >
                            Aplikasi <span className="text-red-500">*</span>
                        </label>
                        <select
                            id="bug-application"
                            disabled={!data.module_id}
                            value={data.application_id}
                            onChange={(e) => handleApplicationChange(e.target.value)}
                            className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 disabled:bg-slate-50 disabled:text-slate-400 ${
                                errors.application_id
                                    ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                    : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
                            }`}
                        >
                            <option value="">Pilih aplikasi...</option>
                            <option value={WEBSITE}>Website (Tanpa Aplikasi)</option>
                            {availableApplications.map((app) => (
                                <option key={app.id} value={app.id}>
                                    {app.code ? `[${app.code}] ${app.name}` : app.name}
                                </option>
                            ))}
                        </select>
                        {errors.application_id ? (
                            <p className="mt-1 text-xs text-red-600">{errors.application_id}</p>
                        ) : (
                            errors.test_session_id &&
                            !data.application_id && (
                                <p className="mt-1 text-xs text-red-600">Aplikasi wajib dipilih.</p>
                            )
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="bug-session"
                            className="block text-sm font-medium text-slate-700"
                        >
                            Test Session <span className="text-red-500">*</span>
                        </label>
                        <select
                            id="bug-session"
                            disabled={!data.module_id || availableSessions.length === 0}
                            value={data.test_session_id}
                            onChange={(e) => handleSessionChange(e.target.value)}
                            className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 disabled:bg-slate-50 disabled:text-slate-400 ${
                                errors.test_session_id
                                    ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                    : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
                            }`}
                        >
                            <option value="">
                                {!data.application_id
                                    ? 'Pilih aplikasi dahulu'
                                    : availableSessions.length > 0
                                      ? 'Pilih test session...'
                                      : data.application_id === WEBSITE
                                        ? 'Belum ada session website di modul ini'
                                        : 'Belum ada session untuk aplikasi ini'}
                            </option>
                            <SessionOptions
                                sessions={availableSessions}
                                modules={modules}
                                applications={applications}
                            />
                        </select>
                        {errors.test_session_id && (
                            <p className="mt-1 text-xs text-red-600">{errors.test_session_id}</p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="bug-date"
                            className="block text-sm font-medium text-slate-700"
                        >
                            Discovered Date <span className="text-red-500">*</span>
                        </label>
                        <input
                            id="bug-date"
                            type="date"
                            value={data.discovered_date}
                            onChange={(e) => setData('discovered_date', e.target.value)}
                            className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                                errors.discovered_date
                                    ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                    : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
                            }`}
                        />
                        {errors.discovered_date && (
                            <p className="mt-1 text-xs text-red-600">{errors.discovered_date}</p>
                        )}
                    </div>
                </div>

                {/* Inherited Context Box */}
                {selectedSession && (
                    <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-xs text-slate-600">
                                <span className="font-semibold text-slate-800">
                                    Konteks dari {selectedSession.session_code}:
                                </span>{' '}
                                {selectedSession.application?.name ??
                                    (selectedSession.platform === 'website'
                                        ? 'Website'
                                        : '-')}{' '}
                                ·{' '}
                                {selectedSession.platform
                                    ? PLATFORM_LABELS[selectedSession.platform]
                                    : '-'}{' '}
                                ·{' '}
                                {selectedSession.environment
                                    ? ENVIRONMENT_LABELS[selectedSession.environment]
                                    : '-'}{' '}
                                · {formatDate(selectedSession.testing_date)}
                            </div>
                            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                                <input
                                    type="checkbox"
                                    checked={data.is_context_overridden}
                                    onChange={(e) => handleOverrideToggle(e.target.checked)}
                                    className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                                />
                                <span>Override konteks khusus bug ini</span>
                            </label>
                        </div>

                        {data.is_context_overridden ? (
                            <div className="mt-3 grid gap-3 border-t border-slate-200 pt-3 sm:grid-cols-2 lg:grid-cols-3">
                                <div>
                                    <label className="block text-xs font-medium text-slate-600">
                                        Platform
                                    </label>
                                    <select
                                        value={data.platform}
                                        onChange={(e) =>
                                            setData('platform', e.target.value as Platform)
                                        }
                                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                                    >
                                        <option value="website">Website</option>
                                        <option value="android">Android</option>
                                        <option value="ios">iOS</option>
                                    </select>
                                    {errors.platform && (
                                        <p className="mt-1 text-xs text-red-600">
                                            {errors.platform}
                                        </p>
                                    )}
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-600">
                                        Environment
                                    </label>
                                    <select
                                        value={data.environment}
                                        onChange={(e) =>
                                            setData('environment', e.target.value as Environment)
                                        }
                                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                                    >
                                        <option value="pre_production">Pre-production</option>
                                        <option value="production">Production</option>
                                    </select>
                                    {errors.environment && (
                                        <p className="mt-1 text-xs text-red-600">
                                            {errors.environment}
                                        </p>
                                    )}
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-600">
                                        App Version
                                    </label>
                                    <input
                                        type="text"
                                        value={data.app_version}
                                        onChange={(e) => setData('app_version', e.target.value)}
                                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-600">
                                        Build Number
                                    </label>
                                    <input
                                        type="text"
                                        value={data.build_number}
                                        onChange={(e) => setData('build_number', e.target.value)}
                                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-600">
                                        Release Version
                                    </label>
                                    <input
                                        type="text"
                                        value={data.release_version}
                                        onChange={(e) => setData('release_version', e.target.value)}
                                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-600">
                                        Build Version
                                    </label>
                                    <input
                                        type="text"
                                        value={data.build_version}
                                        onChange={(e) => setData('build_version', e.target.value)}
                                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                                    />
                                </div>
                            </div>
                        ) : (
                            <p className="mt-1.5 text-xs text-slate-500">
                                Nilai aplikasi, platform, environment, dan versi akan otomatis
                                mengikuti Test Session tanpa mengubah data sesi asli.
                            </p>
                        )}
                    </div>
                )}
            </section>

            {/* B. Bug Details */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                <h2 className="text-base font-semibold text-slate-900">B. Detail Bug</h2>
                <div className="mt-4 space-y-4">
                    <div>
                        <label
                            htmlFor="bug-title"
                            className="block text-sm font-medium text-slate-700"
                        >
                            Bug Title <span className="text-red-500">*</span>
                        </label>
                        <input
                            id="bug-title"
                            type="text"
                            placeholder="Contoh: Tombol Save pada Stock Adjustment menghasilkan error 500"
                            value={data.title}
                            onChange={(e) => setData('title', e.target.value)}
                            className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                                errors.title
                                    ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                    : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
                            }`}
                        />
                        {errors.title && (
                            <p className="mt-1 text-xs text-red-600">{errors.title}</p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="bug-description"
                            className="block text-sm font-medium text-slate-700"
                        >
                            Bug Description <span className="text-red-500">*</span>
                        </label>
                        <textarea
                            id="bug-description"
                            rows={3}
                            placeholder="Jelaskan masalah yang ditemukan secara jelas dan ringkas..."
                            value={data.description}
                            onChange={(e) => setData('description', e.target.value)}
                            className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                                errors.description
                                    ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                    : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
                            }`}
                        />
                        {errors.description && (
                            <p className="mt-1 text-xs text-red-600">{errors.description}</p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="bug-preconditions"
                            className="block text-sm font-medium text-slate-700"
                        >
                            Preconditions{' '}
                            <span className="text-xs font-normal text-slate-400">(opsional)</span>
                        </label>
                        <textarea
                            id="bug-preconditions"
                            rows={2}
                            placeholder="Contoh: User sudah login sebagai admin gudang dan terdapat minimal 1 item stok..."
                            value={data.preconditions}
                            onChange={(e) => setData('preconditions', e.target.value)}
                            className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                        />
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                        <div>
                            <label
                                htmlFor="bug-expected"
                                className="block text-sm font-medium text-slate-700"
                            >
                                Expected Result <span className="text-red-500">*</span>
                            </label>
                            <textarea
                                id="bug-expected"
                                rows={3}
                                placeholder="Hasil yang seharusnya terjadi..."
                                value={data.expected_result}
                                onChange={(e) => setData('expected_result', e.target.value)}
                                className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                                    errors.expected_result
                                        ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                        : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
                                }`}
                            />
                            {errors.expected_result && (
                                <p className="mt-1 text-xs text-red-600">
                                    {errors.expected_result}
                                </p>
                            )}
                        </div>

                        <div>
                            <label
                                htmlFor="bug-actual"
                                className="block text-sm font-medium text-slate-700"
                            >
                                Actual Result <span className="text-red-500">*</span>
                            </label>
                            <textarea
                                id="bug-actual"
                                rows={3}
                                placeholder="Hasil yang benar-benar terjadi saat pengujian..."
                                value={data.actual_result}
                                onChange={(e) => setData('actual_result', e.target.value)}
                                className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                                    errors.actual_result
                                        ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                        : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
                                }`}
                            />
                            {errors.actual_result && (
                                <p className="mt-1 text-xs text-red-600">{errors.actual_result}</p>
                            )}
                        </div>
                    </div>
                </div>
            </section>

            {/* C. Reproduction Steps */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                <h2 className="text-base font-semibold text-slate-900">C. Langkah Reproduksi</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                    Tambah, edit, hapus, dan geser (drag &amp; drop) untuk mengatur urutan langkah.
                </p>
                <div className="mt-4">
                    <BugStepBuilder steps={steps} errors={errors} onChange={setSteps} />
                </div>
            </section>

            {/* D. Initial Bug Analysis & E/F/H. Severity, Priority, Status */}
            <div className="grid gap-6 lg:grid-cols-2">
                <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                    <h2 className="text-base font-semibold text-slate-900">D. Analisis Awal QA</h2>
                    <div className="mt-2 flex items-start gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>
                            <strong>Suspected Area</strong> wajib diisi karena digunakan pada kode
                            bug otomatis. Bagian ini adalah dugaan awal QA, bukan root cause yang
                            sudah dikonfirmasi developer.
                        </span>
                    </div>

                    <div className="mt-4 space-y-4">
                        <div className="grid gap-4 sm:grid-cols-3">
                            <div>
                                <label
                                    htmlFor="bug-initial"
                                    className="block text-sm font-medium text-slate-700"
                                >
                                    Inisial Kode Bug
                                </label>
                                <input
                                    id="bug-initial"
                                    type="text"
                                    maxLength={4}
                                    placeholder={defaultBugCodeFormat?.initial ?? 'A'}
                                    value={data.reporter_initial}
                                    onChange={(e) =>
                                        setData(
                                            'reporter_initial',
                                            e.target.value
                                                .replace(/[^A-Za-z0-9]/g, '')
                                                .toUpperCase(),
                                        )
                                    }
                                    className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 font-mono text-sm uppercase text-slate-900 focus:outline-none focus:ring-2 ${
                                        errors.reporter_initial
                                            ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                            : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
                                    }`}
                                />
                                {errors.reporter_initial && (
                                    <p className="mt-1 text-xs text-red-600">
                                        {errors.reporter_initial}
                                    </p>
                                )}
                            </div>

                            <div className="sm:col-span-2">
                                <label
                                    htmlFor="bug-area"
                                    className="block text-sm font-medium text-slate-700"
                                >
                                    Suspected Area <span className="text-red-500">*</span>
                                </label>
                                <select
                                    id="bug-area"
                                    value={data.suspected_area}
                                    onChange={(e) =>
                                        setData(
                                            'suspected_area',
                                            e.target.value as SuspectedArea | '',
                                        )
                                    }
                                    className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                                        errors.suspected_area
                                            ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                            : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
                                    }`}
                                >
                                    <option value="">Pilih suspected area...</option>
                                    <option value="frontend">Frontend (FE)</option>
                                    <option value="backend">Backend (BE)</option>
                                    <option value="database">Database (DB)</option>
                                    <option value="api_integration">API / Integration (API)</option>
                                    <option value="infrastructure">
                                        Infrastructure / Server (INF)
                                    </option>
                                    <option value="unknown">Unknown (UNK)</option>
                                </select>
                                {errors.suspected_area && (
                                    <p className="mt-1 text-xs text-red-600">
                                        {errors.suspected_area}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div>
                            <label
                                htmlFor="bug-cause"
                                className="block text-sm font-medium text-slate-700"
                            >
                                Suspected Cause{' '}
                                <span className="text-xs font-normal text-slate-400">
                                    (opsional)
                                </span>
                            </label>
                            <textarea
                                id="bug-cause"
                                rows={3}
                                placeholder="Tuliskan dugaan penyebab jika ada..."
                                value={data.suspected_cause}
                                onChange={(e) => setData('suspected_cause', e.target.value)}
                                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                            />
                        </div>
                    </div>
                </section>

                <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                    <h2 className="text-base font-semibold text-slate-900">
                        E. Severity, Priority &amp; Status
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                        Severity (dampak sistem) dan Priority (urgensi perbaikan) dicatat terpisah.
                    </p>

                    <div className="mt-4 space-y-4">
                        <div>
                            <label
                                htmlFor="bug-severity"
                                className="block text-sm font-medium text-slate-700"
                            >
                                Severity <span className="text-red-500">*</span>
                            </label>
                            <select
                                id="bug-severity"
                                value={data.severity}
                                onChange={(e) =>
                                    setData('severity', e.target.value as BugSeverity)
                                }
                                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                            >
                                <option value="critical">Critical</option>
                                <option value="high">High</option>
                                <option value="medium">Medium</option>
                                <option value="low">Low</option>
                            </select>
                            {errors.severity && (
                                <p className="mt-1 text-xs text-red-600">{errors.severity}</p>
                            )}
                        </div>

                        <div>
                            <label
                                htmlFor="bug-priority"
                                className="block text-sm font-medium text-slate-700"
                            >
                                Priority <span className="text-red-500">*</span>
                            </label>
                            <select
                                id="bug-priority"
                                value={data.priority}
                                onChange={(e) =>
                                    setData('priority', e.target.value as BugPriority)
                                }
                                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                            >
                                <option value="high">High</option>
                                <option value="medium">Medium</option>
                                <option value="low">Low</option>
                            </select>
                            {errors.priority && (
                                <p className="mt-1 text-xs text-red-600">{errors.priority}</p>
                            )}
                        </div>

                        <div>
                            <label
                                htmlFor="bug-status"
                                className="block text-sm font-medium text-slate-700"
                            >
                                Status Pribadi <span className="text-red-500">*</span>
                            </label>
                            <select
                                id="bug-status"
                                value={data.status}
                                onChange={(e) => setData('status', e.target.value as BugStatus)}
                                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                            >
                                <option value="open">Open</option>
                                <option value="in_progress">In Progress</option>
                                <option value="fixed">Fixed</option>
                                <option value="retest">Retest</option>
                                <option value="closed">Closed</option>
                            </select>
                            {errors.status && (
                                <p className="mt-1 text-xs text-red-600">{errors.status}</p>
                            )}
                        </div>
                    </div>
                </section>
            </div>

            {/* F. Device & Browser Information */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                <h2 className="text-base font-semibold text-slate-900">
                    F. Informasi Perangkat &amp; Browser{' '}
                    <span className="text-xs font-normal text-slate-400">(opsional)</span>
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                    {effectivePlatform === 'website'
                        ? 'Contoh Website: ASUS Laptop · Windows 11 · Google Chrome 140.x.'
                        : 'Contoh Mobile: Samsung Galaxy · Android 15 (App Version & Build Number diambil dari konteks di atas).'}
                </p>

                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                        <label
                            htmlFor="bug-device"
                            className="block text-sm font-medium text-slate-700"
                        >
                            Device Name
                        </label>
                        <input
                            id="bug-device"
                            type="text"
                            placeholder={
                                effectivePlatform === 'website' ? 'ASUS Laptop' : 'Samsung Galaxy'
                            }
                            value={data.device_name}
                            onChange={(e) => setData('device_name', e.target.value)}
                            className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                    </div>
                    <div>
                        <label
                            htmlFor="bug-os"
                            className="block text-sm font-medium text-slate-700"
                        >
                            Operating System
                        </label>
                        <input
                            id="bug-os"
                            type="text"
                            placeholder={
                                effectivePlatform === 'website'
                                    ? 'Windows'
                                    : effectivePlatform === 'ios'
                                      ? 'iOS'
                                      : 'Android'
                            }
                            value={data.os_name}
                            onChange={(e) => setData('os_name', e.target.value)}
                            className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                    </div>
                    <div>
                        <label
                            htmlFor="bug-os-ver"
                            className="block text-sm font-medium text-slate-700"
                        >
                            OS Version
                        </label>
                        <input
                            id="bug-os-ver"
                            type="text"
                            placeholder={effectivePlatform === 'website' ? '11' : '15'}
                            value={data.os_version}
                            onChange={(e) => setData('os_version', e.target.value)}
                            className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                    </div>
                    <div>
                        <label
                            htmlFor="bug-browser"
                            className="block text-sm font-medium text-slate-700"
                        >
                            Browser
                        </label>
                        <input
                            id="bug-browser"
                            type="text"
                            placeholder="Google Chrome"
                            value={data.browser_name}
                            onChange={(e) => setData('browser_name', e.target.value)}
                            className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                    </div>
                    <div>
                        <label
                            htmlFor="bug-browser-ver"
                            className="block text-sm font-medium text-slate-700"
                        >
                            Browser Version
                        </label>
                        <input
                            id="bug-browser-ver"
                            type="text"
                            placeholder="140.x"
                            value={data.browser_version}
                            onChange={(e) => setData('browser_version', e.target.value)}
                            className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                    </div>
                </div>
            </section>

            {/* Submit Bar */}
            <div className="flex flex-wrap items-center justify-end gap-2.5">
                <Link
                    href={cancelHref}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                    Batal
                </Link>
                <button
                    type="submit"
                    disabled={processing}
                    className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
                >
                    {processing && <Spinner className="h-4 w-4 text-white" />}
                    <span>{isEditing ? 'Simpan Perubahan' : 'Simpan Bug Report'}</span>
                </button>
            </div>
        </form>
    );
}
