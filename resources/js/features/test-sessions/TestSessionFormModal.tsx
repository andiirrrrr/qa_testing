import { useEffect, useMemo, type FormEvent } from 'react';
import { useForm } from '@inertiajs/react';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import type {
    ApplicationOption,
    Environment,
    ModuleOption,
    Platform,
    TestSessionItem,
} from '@/types';

interface TestSessionFormModalProps {
    open: boolean;
    session: TestSessionItem | null;
    modules: ModuleOption[];
    applications: ApplicationOption[];
    defaultModuleId?: number;
    defaultApplicationId?: number;
    onClose: () => void;
}

function todayIso(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

export function TestSessionFormModal({
    open,
    session,
    modules,
    applications,
    defaultModuleId,
    defaultApplicationId,
    onClose,
}: TestSessionFormModalProps) {
    const isEditing = session !== null;

    const { data, setData, post, put, processing, errors, clearErrors } = useForm<{
        module_id: string;
        application_id: string;
        name: string;
        testing_date: string;
        platform: Platform;
        environment: Environment;
        app_version: string;
        build_number: string;
        release_version: string;
        build_version: string;
        start_time: string;
        end_time: string;
        notes: string;
    }>({
        module_id: '',
        application_id: '',
        name: '',
        testing_date: todayIso(),
        platform: 'website',
        environment: 'pre_production',
        app_version: '',
        build_number: '',
        release_version: '',
        build_version: '',
        start_time: '',
        end_time: '',
        notes: '',
    });

    useEffect(() => {
        if (!open) return;
        clearErrors();

        const resolvedModuleId = session
            ? String(session.module_id)
            : defaultModuleId
              ? String(defaultModuleId)
              : modules[0]
                ? String(modules[0].id)
                : '';

        const appsInModule = applications.filter(
            (a) => String(a.module_id) === resolvedModuleId,
        );

        const resolvedPlatform: Platform = session?.platform ?? 'website';

        const resolvedAppId =
            resolvedPlatform === 'website'
                ? ''
                : session && session.application_id
                  ? String(session.application_id)
                  : defaultApplicationId &&
                      appsInModule.some((a) => a.id === defaultApplicationId)
                    ? String(defaultApplicationId)
                    : appsInModule[0]
                      ? String(appsInModule[0].id)
                      : '';

        setData({
            module_id: resolvedModuleId,
            application_id: resolvedAppId,
            name: session?.name ?? '',
            testing_date: session?.testing_date ?? todayIso(),
            platform: resolvedPlatform,
            environment: session?.environment ?? 'pre_production',
            app_version: session?.app_version ?? '',
            build_number: session?.build_number ?? '',
            release_version: session?.release_version ?? '',
            build_version: session?.build_version ?? '',
            start_time: session?.start_time ? session.start_time.slice(0, 5) : '',
            end_time: session?.end_time ? session.end_time.slice(0, 5) : '',
            notes: session?.notes ?? '',
        });
    }, [open, session, defaultModuleId, defaultApplicationId]);

    const filteredApps = useMemo(() => {
        if (!data.module_id) return [];
        return applications.filter((a) => String(a.module_id) === data.module_id);
    }, [applications, data.module_id]);

    function handleModuleChange(nextModuleId: string) {
        const nextApps = applications.filter((a) => String(a.module_id) === nextModuleId);
        setData((prev) => ({
            ...prev,
            module_id: nextModuleId,
            application_id:
                prev.platform === 'website'
                    ? ''
                    : nextApps[0]
                      ? String(nextApps[0].id)
                      : '',
        }));
    }

    function handlePlatformChange(nextPlatform: Platform) {
        const nextApps = applications.filter((a) => String(a.module_id) === data.module_id);
        setData((prev) => ({
            ...prev,
            platform: nextPlatform,
            application_id:
                nextPlatform === 'website'
                    ? ''
                    : prev.application_id &&
                        nextApps.some((a) => String(a.id) === prev.application_id)
                      ? prev.application_id
                      : nextApps[0]
                        ? String(nextApps[0].id)
                        : '',
        }));
    }

    function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (isEditing && session) {
            put(`/test-sessions/${session.id}`, {
                preserveScroll: true,
                onSuccess: () => onClose(),
            });
        } else {
            post('/test-sessions', {
                preserveScroll: true,
                onSuccess: () => onClose(),
            });
        }
    }

    const isWebsite = data.platform === 'website';

    return (
        <Modal
            open={open}
            title={isEditing ? 'Edit Test Session' : 'Buat Test Session'}
            description="Pilih modul dan platform. Untuk iOS / Android, pilih aplikasi yang diuji; untuk Website langsung menggunakan nama modul."
            maxWidth="xl"
            onClose={onClose}
        >
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label
                            htmlFor="ts-module"
                            className="block text-sm font-medium text-slate-700"
                        >
                            Modul <span className="text-red-500">*</span>
                        </label>
                        <select
                            id="ts-module"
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
                            htmlFor="ts-platform"
                            className="block text-sm font-medium text-slate-700"
                        >
                            Platform <span className="text-red-500">*</span>
                        </label>
                        <select
                            id="ts-platform"
                            value={data.platform}
                            onChange={(e) => handlePlatformChange(e.target.value as Platform)}
                            className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                        >
                            <option value="website">Website</option>
                            <option value="android">Android</option>
                            <option value="ios">iOS</option>
                        </select>
                        {errors.platform && (
                            <p className="mt-1 text-xs text-red-600">{errors.platform}</p>
                        )}
                    </div>
                </div>

                {isWebsite ? (
                    <div className="rounded-lg border border-blue-100 bg-blue-50/60 px-3.5 py-2.5 text-xs text-blue-800">
                        Untuk platform <strong>Website</strong>, sesi langsung terhubung ke nama{' '}
                        <strong>Modul</strong> tanpa memilih aplikasi.
                    </div>
                ) : (
                    <div>
                        <label
                            htmlFor="ts-app"
                            className="block text-sm font-medium text-slate-700"
                        >
                            Aplikasi <span className="text-red-500">*</span>
                        </label>
                        <select
                            id="ts-app"
                            disabled={!data.module_id || filteredApps.length === 0}
                            value={data.application_id}
                            onChange={(e) => setData('application_id', e.target.value)}
                            className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 disabled:bg-slate-50 disabled:text-slate-400 ${
                                errors.application_id
                                    ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                    : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
                            }`}
                        >
                            <option value="">
                                {filteredApps.length === 0
                                    ? 'Belum ada aplikasi di modul ini'
                                    : 'Pilih aplikasi...'}
                            </option>
                            {filteredApps.map((app) => (
                                <option key={app.id} value={app.id}>
                                    {app.code ? `[${app.code}] ${app.name}` : app.name}
                                </option>
                            ))}
                        </select>
                        {errors.application_id && (
                            <p className="mt-1 text-xs text-red-600">{errors.application_id}</p>
                        )}
                    </div>
                )}

                <div className="grid gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                        <label
                            htmlFor="ts-name"
                            className="block text-sm font-medium text-slate-700"
                        >
                            Session Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            id="ts-name"
                            type="text"
                            placeholder="Contoh: Regression POS v2.4"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                                errors.name
                                    ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                    : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
                            }`}
                        />
                        {errors.name && (
                            <p className="mt-1 text-xs text-red-600">{errors.name}</p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="ts-date"
                            className="block text-sm font-medium text-slate-700"
                        >
                            Testing Date <span className="text-red-500">*</span>
                        </label>
                        <input
                            id="ts-date"
                            type="date"
                            value={data.testing_date}
                            onChange={(e) => setData('testing_date', e.target.value)}
                            className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                                errors.testing_date
                                    ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                    : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
                            }`}
                        />
                        {errors.testing_date && (
                            <p className="mt-1 text-xs text-red-600">{errors.testing_date}</p>
                        )}
                    </div>
                </div>

                <div>
                    <label
                        htmlFor="ts-env"
                        className="block text-sm font-medium text-slate-700"
                    >
                        Environment <span className="text-red-500">*</span>
                    </label>
                    <select
                        id="ts-env"
                        value={data.environment}
                        onChange={(e) => setData('environment', e.target.value as Environment)}
                        className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                    >
                        <option value="pre_production">Pre-production</option>
                        <option value="production">Production</option>
                    </select>
                    {errors.environment && (
                        <p className="mt-1 text-xs text-red-600">{errors.environment}</p>
                    )}
                </div>

                {/* Version Metadata */}
                <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
                    <p className="text-xs font-medium text-slate-600">
                        Informasi Versi &amp; Build{' '}
                        <span className="font-normal text-slate-400">
                            (opsional —{' '}
                            {isWebsite
                                ? 'untuk website utamakan Release/Build Version'
                                : 'untuk mobile utamakan App Version/Build Number'}
                            )
                        </span>
                    </p>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <div>
                            <label
                                htmlFor="ts-app-version"
                                className="block text-xs font-medium text-slate-600"
                            >
                                App Version
                            </label>
                            <input
                                id="ts-app-version"
                                type="text"
                                placeholder="Contoh: 1.2.5"
                                value={data.app_version}
                                onChange={(e) => setData('app_version', e.target.value)}
                                className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="ts-build-number"
                                className="block text-xs font-medium text-slate-600"
                            >
                                Build Number
                            </label>
                            <input
                                id="ts-build-number"
                                type="text"
                                placeholder="Contoh: 125"
                                value={data.build_number}
                                onChange={(e) => setData('build_number', e.target.value)}
                                className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="ts-release-version"
                                className="block text-xs font-medium text-slate-600"
                            >
                                Release Version
                            </label>
                            <input
                                id="ts-release-version"
                                type="text"
                                placeholder="Contoh: v2026.12.1"
                                value={data.release_version}
                                onChange={(e) => setData('release_version', e.target.value)}
                                className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                            />
                        </div>
                        <div>
                            <label
                                htmlFor="ts-build-version"
                                className="block text-xs font-medium text-slate-600"
                            >
                                Build Version
                            </label>
                            <input
                                id="ts-build-version"
                                type="text"
                                placeholder="Contoh: 20261220.2"
                                value={data.build_version}
                                onChange={(e) => setData('build_version', e.target.value)}
                                className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                            />
                        </div>
                    </div>
                </div>

                {/* Time Range */}
                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label
                            htmlFor="ts-start"
                            className="block text-sm font-medium text-slate-700"
                        >
                            Start Time{' '}
                            <span className="text-xs font-normal text-slate-400">(opsional)</span>
                        </label>
                        <input
                            id="ts-start"
                            type="time"
                            value={data.start_time}
                            onChange={(e) => setData('start_time', e.target.value)}
                            className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                        />
                        {errors.start_time && (
                            <p className="mt-1 text-xs text-red-600">{errors.start_time}</p>
                        )}
                    </div>
                    <div>
                        <label
                            htmlFor="ts-end"
                            className="block text-sm font-medium text-slate-700"
                        >
                            End Time{' '}
                            <span className="text-xs font-normal text-slate-400">(opsional)</span>
                        </label>
                        <input
                            id="ts-end"
                            type="time"
                            value={data.end_time}
                            onChange={(e) => setData('end_time', e.target.value)}
                            className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                                errors.end_time
                                    ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                    : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
                            }`}
                        />
                        {errors.end_time && (
                            <p className="mt-1 text-xs text-red-600">{errors.end_time}</p>
                        )}
                    </div>
                </div>

                <div>
                    <label htmlFor="ts-notes" className="block text-sm font-medium text-slate-700">
                        Catatan{' '}
                        <span className="text-xs font-normal text-slate-400">(opsional)</span>
                    </label>
                    <textarea
                        id="ts-notes"
                        rows={2}
                        placeholder="Catatan cakupan pengujian, akun uji, atau kondisi khusus..."
                        value={data.notes}
                        onChange={(e) => setData('notes', e.target.value)}
                        className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                    />
                    {errors.notes && <p className="mt-1 text-xs text-red-600">{errors.notes}</p>}
                </div>

                <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                    <button
                        type="button"
                        disabled={processing}
                        onClick={onClose}
                        className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                        Batal
                    </button>
                    <button
                        type="submit"
                        disabled={processing}
                        className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
                    >
                        {processing && <Spinner className="h-4 w-4 text-white" />}
                        <span>{isEditing ? 'Simpan Perubahan' : 'Buat Session'}</span>
                    </button>
                </div>
            </form>
        </Modal>
    );
}
