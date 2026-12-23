import { useState, type FormEvent } from 'react';
import { Head, useForm, usePage } from '@inertiajs/react';
import { AppShell } from '@/layouts/AppShell';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Spinner } from '@/components/ui/Spinner';
import { formatBytes } from '@/utils/format';
import type {
    BugCodeFormat,
    Platform,
    SharedPageProps,
    StorageUsage,
    SuspectedArea,
    SystemInfo,
    UserPreferences,
} from '@/types';

interface BugCodeStats {
    active_count: number;
    missing_area_count: number;
    sample_code: string | null;
    sample_module_code: string;
    sample_yymm: string;
}

interface SettingsProps {
    preferences: Required<UserPreferences>;
    storageUsage: StorageUsage;
    bugCodeStats: BugCodeStats;
    systemInfo: SystemInfo;
}

const AREA_FIELDS: Array<{ key: SuspectedArea; label: string }> = [
    { key: 'frontend', label: 'Frontend' },
    { key: 'backend', label: 'Backend' },
    { key: 'database', label: 'Database' },
    { key: 'api_integration', label: 'API / Integration' },
    { key: 'infrastructure', label: 'Infrastructure' },
    { key: 'unknown', label: 'Unknown' },
];

const PLATFORM_FIELDS: Array<{ key: Platform; label: string }> = [
    { key: 'website', label: 'Website' },
    { key: 'ios', label: 'iOS' },
    { key: 'android', label: 'Android' },
];

function sanitizeSegment(value: string, fallback: string, maxLen: number): string {
    const clean = value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    return (clean || fallback).slice(0, maxLen);
}

function previewBugCode(
    format: BugCodeFormat,
    moduleCode: string,
    platform: Platform,
    area: SuspectedArea,
    yymm: string,
    seq = 1,
): string {
    const initial = sanitizeSegment(format.initial, 'A', 4);
    const mod = sanitizeSegment(moduleCode, 'POS', 12);
    const plat = sanitizeSegment(
        format.platform_codes[platform] ?? '',
        platform === 'ios' ? 'APP' : platform === 'android' ? 'APK' : 'WEB',
        6,
    );
    const areaCode = sanitizeSegment(
        format.area_codes[area] ?? '',
        area === 'backend' ? 'BE' : area === 'frontend' ? 'FE' : 'UNK',
        6,
    );
    const num = String(seq).padStart(format.digits || 4, '0');
    return `${initial}-${mod}${plat}${areaCode}${yymm}${num}`;
}

export default function Settings({
    preferences,
    storageUsage,
    bugCodeStats,
    systemInfo,
}: SettingsProps) {
    const { auth } = usePage<SharedPageProps>().props;
    const user = auth.user;
    const [confirmFormatOpen, setConfirmFormatOpen] = useState(false);

    const profileForm = useForm({
        name: user?.name ?? '',
        email: user?.email ?? '',
    });

    const passwordForm = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const prefsForm = useForm({
        default_report_header: preferences.default_report_header,
        default_report_footer: preferences.default_report_footer,
        max_upload_size_mb: String(preferences.max_upload_size_mb),
        webp_quality: String(preferences.webp_quality),
        max_image_dimension: String(preferences.max_image_dimension),
    });

    const bugFormatForm = useForm<{
        initial: string;
        platform_codes: Record<Platform, string>;
        area_codes: Record<SuspectedArea, string>;
        digits: string;
        apply_initial_to_all: boolean;
        resequence: boolean;
    }>({
        initial: preferences.bug_code_format.initial,
        platform_codes: { ...preferences.bug_code_format.platform_codes },
        area_codes: { ...preferences.bug_code_format.area_codes },
        digits: String(preferences.bug_code_format.digits),
        apply_initial_to_all: true,
        resequence: false,
    });

    const previewFormat: BugCodeFormat = {
        initial: bugFormatForm.data.initial,
        platform_codes: bugFormatForm.data.platform_codes,
        area_codes: bugFormatForm.data.area_codes,
        digits: Number(bugFormatForm.data.digits) || 4,
    };

    const previewWeb = previewBugCode(previewFormat, 'HR', 'website', 'frontend', bugCodeStats.sample_yymm);
    const previewIos = previewBugCode(previewFormat, bugCodeStats.sample_module_code, 'ios', 'frontend', bugCodeStats.sample_yymm);
    const previewAndroid = previewBugCode(previewFormat, bugCodeStats.sample_module_code, 'android', 'backend', bugCodeStats.sample_yymm);

    function handleProfileSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        profileForm.put('/settings/profile', {
            preserveScroll: true,
        });
    }

    function handlePasswordSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        passwordForm.put('/settings/password', {
            preserveScroll: true,
            onSuccess: () => passwordForm.reset(),
        });
    }

    function handlePrefsSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        prefsForm.put('/settings/preferences', {
            preserveScroll: true,
        });
    }

    function submitBugCodeFormat() {
        bugFormatForm.put('/settings/bug-code-format', {
            preserveScroll: true,
            onFinish: () => setConfirmFormatOpen(false),
        });
    }

    function handleBugFormatSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (bugCodeStats.active_count > 0) {
            setConfirmFormatOpen(true);
            return;
        }
        submitBugCodeFormat();
    }

    return (
        <AppShell title="Settings">
            <Head title="Settings" />
            <div className="space-y-6">
                <div className="grid gap-6 lg:grid-cols-2">
                    <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                        <h2 className="text-base font-semibold text-slate-900">Profil Akun</h2>
                        <p className="mt-1 text-sm text-slate-500">
                            Perbarui nama tampilan dan alamat email login Anda.
                        </p>

                        <form
                            onSubmit={handleProfileSubmit}
                            className="mt-4 space-y-4"
                            noValidate
                        >
                            <div>
                                <label
                                    htmlFor="profile-name"
                                    className="block text-sm font-medium text-slate-700"
                                >
                                    Nama
                                </label>
                                <input
                                    id="profile-name"
                                    type="text"
                                    value={profileForm.data.name}
                                    onChange={(e) => profileForm.setData('name', e.target.value)}
                                    className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                                />
                                {profileForm.errors.name && (
                                    <p className="mt-1 text-xs text-red-600">
                                        {profileForm.errors.name}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label
                                    htmlFor="profile-email"
                                    className="block text-sm font-medium text-slate-700"
                                >
                                    Email
                                </label>
                                <input
                                    id="profile-email"
                                    type="email"
                                    value={profileForm.data.email}
                                    onChange={(e) => profileForm.setData('email', e.target.value)}
                                    className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                                />
                                {profileForm.errors.email && (
                                    <p className="mt-1 text-xs text-red-600">
                                        {profileForm.errors.email}
                                    </p>
                                )}
                            </div>

                            <button
                                type="submit"
                                disabled={profileForm.processing}
                                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
                            >
                                {profileForm.processing && (
                                    <Spinner className="h-4 w-4 text-white" />
                                )}
                                <span>Simpan Profil</span>
                            </button>
                        </form>
                    </section>

                    <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                        <h2 className="text-base font-semibold text-slate-900">Ubah Kata Sandi</h2>
                        <p className="mt-1 text-sm text-slate-500">
                            Gunakan minimal 8 karakter untuk menjaga keamanan akun.
                        </p>

                        <form
                            onSubmit={handlePasswordSubmit}
                            className="mt-4 space-y-4"
                            noValidate
                        >
                            <div>
                                <label
                                    htmlFor="current-password"
                                    className="block text-sm font-medium text-slate-700"
                                >
                                    Kata Sandi Saat Ini
                                </label>
                                <input
                                    id="current-password"
                                    type="password"
                                    autoComplete="current-password"
                                    value={passwordForm.data.current_password}
                                    onChange={(e) =>
                                        passwordForm.setData('current_password', e.target.value)
                                    }
                                    className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                                />
                                {passwordForm.errors.current_password && (
                                    <p className="mt-1 text-xs text-red-600">
                                        {passwordForm.errors.current_password}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label
                                    htmlFor="new-password"
                                    className="block text-sm font-medium text-slate-700"
                                >
                                    Kata Sandi Baru
                                </label>
                                <input
                                    id="new-password"
                                    type="password"
                                    autoComplete="new-password"
                                    value={passwordForm.data.password}
                                    onChange={(e) =>
                                        passwordForm.setData('password', e.target.value)
                                    }
                                    className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                                />
                                {passwordForm.errors.password && (
                                    <p className="mt-1 text-xs text-red-600">
                                        {passwordForm.errors.password}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label
                                    htmlFor="confirm-password"
                                    className="block text-sm font-medium text-slate-700"
                                >
                                    Konfirmasi Kata Sandi Baru
                                </label>
                                <input
                                    id="confirm-password"
                                    type="password"
                                    autoComplete="new-password"
                                    value={passwordForm.data.password_confirmation}
                                    onChange={(e) =>
                                        passwordForm.setData(
                                            'password_confirmation',
                                            e.target.value,
                                        )
                                    }
                                    className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                                />
                                {passwordForm.errors.password_confirmation && (
                                    <p className="mt-1 text-xs text-red-600">
                                        {passwordForm.errors.password_confirmation}
                                    </p>
                                )}
                            </div>

                            <button
                                type="submit"
                                disabled={passwordForm.processing}
                                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
                            >
                                {passwordForm.processing && (
                                    <Spinner className="h-4 w-4 text-white" />
                                )}
                                <span>Perbarui Kata Sandi</span>
                            </button>
                        </form>
                    </section>
                </div>

                {/* Bug Code Format */}
                <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                    <h2 className="text-base font-semibold text-slate-900">Format Kode Bug</h2>
                    <p className="mt-1 text-sm text-slate-500">
                        Pola otomatis:{' '}
                        <span className="font-mono text-xs font-medium text-slate-700">
                            {'{INISIAL}-{MODUL}{PLATFORM}{AREA}{YYMM}{NOMOR}'}
                        </span>
                        . Saat diterapkan, seluruh bug aktif akan diperbarui mengikuti format ini.
                    </p>

                    <form onSubmit={handleBugFormatSubmit} className="mt-4 space-y-5" noValidate>
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            <div>
                                <label
                                    htmlFor="bug-format-initial"
                                    className="block text-sm font-medium text-slate-700"
                                >
                                    Inisial Default <span className="text-red-500">*</span>
                                </label>
                                <input
                                    id="bug-format-initial"
                                    type="text"
                                    maxLength={4}
                                    placeholder="A"
                                    value={bugFormatForm.data.initial}
                                    onChange={(e) =>
                                        bugFormatForm.setData(
                                            'initial',
                                            e.target.value
                                                .replace(/[^A-Za-z0-9]/g, '')
                                                .toUpperCase(),
                                        )
                                    }
                                    className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 font-mono text-sm uppercase text-slate-900 focus:outline-none focus:ring-2 ${
                                        bugFormatForm.errors.initial
                                            ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                            : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
                                    }`}
                                />
                                {bugFormatForm.errors.initial && (
                                    <p className="mt-1 text-xs text-red-600">
                                        {bugFormatForm.errors.initial}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label
                                    htmlFor="bug-format-digits"
                                    className="block text-sm font-medium text-slate-700"
                                >
                                    Jumlah Digit Nomor
                                </label>
                                <select
                                    id="bug-format-digits"
                                    value={bugFormatForm.data.digits}
                                    onChange={(e) =>
                                        bugFormatForm.setData('digits', e.target.value)
                                    }
                                    className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                                >
                                    <option value="3">3 digit (001)</option>
                                    <option value="4">4 digit (0001)</option>
                                    <option value="5">5 digit (00001)</option>
                                    <option value="6">6 digit (000001)</option>
                                </select>
                                {bugFormatForm.errors.digits && (
                                    <p className="mt-1 text-xs text-red-600">
                                        {bugFormatForm.errors.digits}
                                    </p>
                                )}
                            </div>

                            <div className="sm:col-span-2">
                                <p className="block text-sm font-medium text-slate-700">
                                    Kode Platform
                                </p>
                                <div className="mt-1.5 grid grid-cols-3 gap-2">
                                    {PLATFORM_FIELDS.map(({ key, label }) => (
                                        <div key={key}>
                                            <label
                                                htmlFor={`bug-plat-${key}`}
                                                className="sr-only"
                                            >
                                                Kode {label}
                                            </label>
                                            <div className="relative">
                                                <input
                                                    id={`bug-plat-${key}`}
                                                    type="text"
                                                    maxLength={6}
                                                    value={bugFormatForm.data.platform_codes[key]}
                                                    onChange={(e) =>
                                                        bugFormatForm.setData('platform_codes', {
                                                            ...bugFormatForm.data.platform_codes,
                                                            [key]: e.target.value
                                                                .replace(/[^A-Za-z0-9]/g, '')
                                                                .toUpperCase(),
                                                        })
                                                    }
                                                    className="block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs uppercase text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                                                />
                                                <span className="mt-0.5 block text-[10px] text-slate-500">
                                                    {label}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div>
                            <p className="block text-sm font-medium text-slate-700">
                                Kode Suspected Area
                            </p>
                            <div className="mt-1.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                                {AREA_FIELDS.map(({ key, label }) => (
                                    <div key={key}>
                                        <label
                                            htmlFor={`bug-area-code-${key}`}
                                            className="block text-[11px] font-medium text-slate-500"
                                        >
                                            {label}
                                        </label>
                                        <input
                                            id={`bug-area-code-${key}`}
                                            type="text"
                                            maxLength={6}
                                            value={bugFormatForm.data.area_codes[key]}
                                            onChange={(e) =>
                                                bugFormatForm.setData('area_codes', {
                                                    ...bugFormatForm.data.area_codes,
                                                    [key]: e.target.value
                                                        .replace(/[^A-Za-z0-9]/g, '')
                                                        .toUpperCase(),
                                                })
                                            }
                                            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs uppercase text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-6">
                            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                                <input
                                    type="checkbox"
                                    checked={bugFormatForm.data.apply_initial_to_all}
                                    onChange={(e) =>
                                        bugFormatForm.setData(
                                            'apply_initial_to_all',
                                            e.target.checked,
                                        )
                                    }
                                    className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                                />
                                <span>
                                    Terapkan inisial default ke semua bug yang sudah ada
                                </span>
                            </label>

                            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                                <input
                                    type="checkbox"
                                    checked={bugFormatForm.data.resequence}
                                    onChange={(e) =>
                                        bugFormatForm.setData('resequence', e.target.checked)
                                    }
                                    className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                                />
                                <span>Urutkan ulang nomor mulai dari 1 per grup</span>
                            </label>
                        </div>

                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm">
                            <p className="text-xs font-medium text-slate-600">Contoh hasil:</p>
                            <div className="mt-2 flex flex-wrap gap-2">
                                <span className="rounded bg-slate-900 px-2.5 py-1 font-mono text-xs font-semibold text-white">
                                    {previewWeb}
                                </span>
                                <span className="rounded bg-slate-900 px-2.5 py-1 font-mono text-xs font-semibold text-white">
                                    {previewIos}
                                </span>
                                <span className="rounded bg-slate-900 px-2.5 py-1 font-mono text-xs font-semibold text-white">
                                    {previewAndroid}
                                </span>
                            </div>
                            <p className="mt-2 text-xs text-slate-500">
                                {bugCodeStats.active_count > 0
                                    ? `${bugCodeStats.active_count} bug aktif akan langsung disesuaikan. Snapshot lama di Report History tidak berubah.`
                                    : 'Belum ada bug aktif. Format ini akan digunakan saat bug pertama dibuat.'}
                                {bugCodeStats.missing_area_count > 0 && (
                                    <span className="mt-1 block text-amber-700">
                                        Catatan: ada {bugCodeStats.missing_area_count} bug lama
                                        dengan suspected area kosong — akan otomatis memakai kode{' '}
                                        <span className="font-mono font-semibold">
                                            {bugFormatForm.data.area_codes.unknown || 'UNK'}
                                        </span>{' '}
                                        sampai Anda melengkapinya.
                                    </span>
                                )}
                            </p>
                        </div>

                        <button
                            type="submit"
                            disabled={bugFormatForm.processing}
                            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
                        >
                            {bugFormatForm.processing && (
                                <Spinner className="h-4 w-4 text-white" />
                            )}
                            <span>Terapkan Format Kode Bug</span>
                        </button>
                    </form>
                </section>

                {/* Upload & Report Defaults */}
                <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                    <h2 className="text-base font-semibold text-slate-900">
                        Pengaturan Upload, Optimasi Gambar &amp; Default Laporan
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                        Optimasi otomatis menggunakan WebP tanpa memotong atau memperbesar gambar.
                        Teks kecil pada screenshot tetap dijaga keterbacaannya.
                    </p>

                    <form onSubmit={handlePrefsSubmit} className="mt-4 space-y-4" noValidate>
                        <div className="grid gap-4 sm:grid-cols-3">
                            <div>
                                <label
                                    htmlFor="pref-max-size"
                                    className="block text-sm font-medium text-slate-700"
                                >
                                    Maks Ukuran per File (MB)
                                </label>
                                <input
                                    id="pref-max-size"
                                    type="number"
                                    min={1}
                                    max={50}
                                    value={prefsForm.data.max_upload_size_mb}
                                    onChange={(e) =>
                                        prefsForm.setData('max_upload_size_mb', e.target.value)
                                    }
                                    className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                                />
                                {prefsForm.errors.max_upload_size_mb && (
                                    <p className="mt-1 text-xs text-red-600">
                                        {prefsForm.errors.max_upload_size_mb}
                                    </p>
                                )}
                            </div>
                            <div>
                                <label
                                    htmlFor="pref-webp-quality"
                                    className="block text-sm font-medium text-slate-700"
                                >
                                    Kualitas WebP (50–100)
                                </label>
                                <input
                                    id="pref-webp-quality"
                                    type="number"
                                    min={50}
                                    max={100}
                                    value={prefsForm.data.webp_quality}
                                    onChange={(e) =>
                                        prefsForm.setData('webp_quality', e.target.value)
                                    }
                                    className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                                />
                                {prefsForm.errors.webp_quality && (
                                    <p className="mt-1 text-xs text-red-600">
                                        {prefsForm.errors.webp_quality}
                                    </p>
                                )}
                            </div>
                            <div>
                                <label
                                    htmlFor="pref-max-dim"
                                    className="block text-sm font-medium text-slate-700"
                                >
                                    Dimensi Maks (px)
                                </label>
                                <input
                                    id="pref-max-dim"
                                    type="number"
                                    min={800}
                                    max={4096}
                                    value={prefsForm.data.max_image_dimension}
                                    onChange={(e) =>
                                        prefsForm.setData('max_image_dimension', e.target.value)
                                    }
                                    className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                                />
                                {prefsForm.errors.max_image_dimension && (
                                    <p className="mt-1 text-xs text-red-600">
                                        {prefsForm.errors.max_image_dimension}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                                <label
                                    htmlFor="pref-header"
                                    className="block text-sm font-medium text-slate-700"
                                >
                                    Default Header Laporan
                                </label>
                                <input
                                    id="pref-header"
                                    type="text"
                                    value={prefsForm.data.default_report_header}
                                    onChange={(e) =>
                                        prefsForm.setData('default_report_header', e.target.value)
                                    }
                                    className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="pref-footer"
                                    className="block text-sm font-medium text-slate-700"
                                >
                                    Default Footer Laporan
                                </label>
                                <input
                                    id="pref-footer"
                                    type="text"
                                    value={prefsForm.data.default_report_footer}
                                    onChange={(e) =>
                                        prefsForm.setData('default_report_footer', e.target.value)
                                    }
                                    className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={prefsForm.processing}
                            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
                        >
                            {prefsForm.processing && (
                                <Spinner className="h-4 w-4 text-white" />
                            )}
                            <span>Simpan Pengaturan</span>
                        </button>
                    </form>
                </section>

                {/* System & Storage Info */}
                <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                    <h2 className="text-base font-semibold text-slate-900">
                        Informasi Sistem &amp; Penyimpanan Private
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                        Seluruh file evidence disimpan terpisah dari folder publik dan hanya dapat
                        diakses setelah autentikasi.
                    </p>

                    <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                        <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                            <dt className="text-xs font-medium text-slate-500">
                                File Private (Evidence &amp; Report)
                            </dt>
                            <dd className="tabular-nums mt-1 font-mono text-sm font-medium text-slate-900">
                                {storageUsage.file_count} file
                            </dd>
                        </div>
                        <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                            <dt className="text-xs font-medium text-slate-500">Ukuran Terpakai</dt>
                            <dd className="tabular-nums mt-1 font-mono text-sm font-medium text-slate-900">
                                {formatBytes(storageUsage.total_bytes)}
                            </dd>
                        </div>
                        <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                            <dt className="text-xs font-medium text-slate-500">Ruang Disk Bebas</dt>
                            <dd className="tabular-nums mt-1 font-mono text-sm font-medium text-slate-900">
                                {formatBytes(storageUsage.disk_free_bytes)}
                            </dd>
                        </div>
                        <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                            <dt className="text-xs font-medium text-slate-500">Database</dt>
                            <dd className="mt-1 font-mono text-sm font-medium text-slate-900">
                                {systemInfo.database_name} (
                                {systemInfo.database_connected ? 'OK' : 'ERR'})
                            </dd>
                        </div>
                        <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                            <dt className="text-xs font-medium text-slate-500">PHP / Laravel</dt>
                            <dd className="mt-1 font-mono text-sm font-medium text-slate-900">
                                {systemInfo.php_version} / {systemInfo.laravel_version}
                            </dd>
                        </div>
                    </dl>
                </section>
            </div>

            <ConfirmDialog
                open={confirmFormatOpen}
                title="Terapkan format kode bug baru?"
                description={`Seluruh ${bugCodeStats.active_count} bug aktif akan diubah kodenya menjadi format seperti "${previewIos}". ${
                    bugFormatForm.data.resequence
                        ? 'Nomor urut akan dirapikan ulang mulai dari 1 per grup modul/platform/area/bulan.'
                        : 'Nomor urut masing-masing bug akan dipertahankan sebisa mungkin.'
                } Snapshot lama di Report History tetap tidak berubah.`}
                confirmLabel="Ya, Terapkan"
                cancelLabel="Batal"
                loading={bugFormatForm.processing}
                onConfirm={submitBugCodeFormat}
                onCancel={() => setConfirmFormatOpen(false)}
            />
        </AppShell>
    );
}
