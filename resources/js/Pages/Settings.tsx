import { useState, type FormEvent } from 'react';
import { Head, useForm, usePage } from '@inertiajs/react';
import { AppShell } from '@/layouts/AppShell';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Spinner } from '@/components/ui/Spinner';
import { PLATFORM_LABELS, formatBytes } from '@/utils/format';
import type {
    BugCodeFormat,
    Platform,
    SharedPageProps,
    StorageUsage,
    SystemInfo,
    UserPreferences,
} from '@/types';

interface PlatformBugStats {
    active_count: number;
    sample_code: string | null;
    sample_entity_code: string;
    sample_year: number;
}

interface SettingsProps {
    preferences: Required<UserPreferences>;
    storageUsage: StorageUsage;
    bugCodePlatformStats: Record<Platform, PlatformBugStats>;
    systemInfo: SystemInfo;
}

const PLATFORM_ORDER: Platform[] = ['website', 'android', 'ios'];

function previewBugCode(
    format: BugCodeFormat,
    number: number,
    year: number,
    entityCode: string,
): string {
    const cleanPrefix = format.prefix.trim().toUpperCase() || 'BUG';
    const cleanEntity = entityCode.trim().toUpperCase();
    const parts: string[] = [];
    if (format.include_entity_code && cleanEntity) {
        parts.push(cleanEntity);
    }
    parts.push(cleanPrefix);
    if (format.include_year) {
        parts.push(String(year));
    }
    parts.push(String(number).padStart(format.digits, '0'));
    return parts.join(format.separator);
}

export default function Settings({
    preferences,
    storageUsage,
    bugCodePlatformStats,
    systemInfo,
}: SettingsProps) {
    const { auth } = usePage<SharedPageProps>().props;
    const user = auth.user;
    const [activePlatform, setActivePlatform] = useState<Platform>('website');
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

    const bugFormatForm = useForm({
        platform: 'website' as Platform,
        prefix: preferences.bug_code_formats.website.prefix,
        separator: preferences.bug_code_formats.website.separator,
        include_entity_code: preferences.bug_code_formats.website.include_entity_code,
        include_year: preferences.bug_code_formats.website.include_year,
        digits: String(preferences.bug_code_formats.website.digits),
        resequence: false,
    });

    const activeStats = bugCodePlatformStats[activePlatform] ?? {
        active_count: 0,
        sample_code: null,
        sample_entity_code: activePlatform === 'website' ? 'HR' : 'HMV',
        sample_year: new Date().getFullYear(),
    };
    const sampleNumberMatch = activeStats.sample_code?.match(/(\d+)$/);
    const sampleNumber = bugFormatForm.data.resequence
        ? 1
        : sampleNumberMatch
          ? Number(sampleNumberMatch[1])
          : 1;
    const previewExample = previewBugCode(
        {
            prefix: bugFormatForm.data.prefix,
            separator: bugFormatForm.data.separator,
            include_entity_code: bugFormatForm.data.include_entity_code,
            include_year: bugFormatForm.data.include_year,
            digits: Number(bugFormatForm.data.digits) || 4,
        },
        sampleNumber,
        activeStats.sample_year,
        activeStats.sample_entity_code,
    );

    function switchPlatformTab(platform: Platform) {
        const cfg = preferences.bug_code_formats[platform];
        setActivePlatform(platform);
        bugFormatForm.clearErrors();
        bugFormatForm.setData({
            platform,
            prefix: cfg.prefix,
            separator: cfg.separator,
            include_entity_code: cfg.include_entity_code,
            include_year: cfg.include_year,
            digits: String(cfg.digits),
            resequence: false,
        });
    }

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
        if (activeStats.active_count > 0) {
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

                {/* Bug Code Format per Platform */}
                <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                    <h2 className="text-base font-semibold text-slate-900">
                        Format Kode Bug per Platform
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                        Atur identitas kode bug berbeda untuk masing-masing platform (Website,
                        Android, dan iOS). Saat disimpan, seluruh bug aktif pada platform yang
                        dipilih akan langsung disesuaikan.
                    </p>

                    <div
                        className="mt-4 inline-flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-1"
                        role="tablist"
                        aria-label="Pilih platform format kode bug"
                    >
                        {PLATFORM_ORDER.map((platform) => {
                            const selected = activePlatform === platform;
                            const count = bugCodePlatformStats[platform]?.active_count ?? 0;
                            return (
                                <button
                                    key={platform}
                                    type="button"
                                    role="tab"
                                    aria-selected={selected}
                                    onClick={() => switchPlatformTab(platform)}
                                    className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-sm font-medium transition ${
                                        selected
                                            ? 'bg-slate-900 text-white shadow-xs'
                                            : 'text-slate-600 hover:bg-white hover:text-slate-900'
                                    }`}
                                >
                                    <span>{PLATFORM_LABELS[platform]}</span>
                                    <span
                                        className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                                            selected
                                                ? 'bg-white/20 text-white'
                                                : 'bg-slate-200 text-slate-600'
                                        }`}
                                    >
                                        {count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    <form onSubmit={handleBugFormatSubmit} className="mt-4 space-y-4" noValidate>
                        <div className="grid gap-4 sm:grid-cols-3">
                            <div>
                                <label
                                    htmlFor="bug-format-prefix"
                                    className="block text-sm font-medium text-slate-700"
                                >
                                    Prefix ({PLATFORM_LABELS[activePlatform]}){' '}
                                    <span className="text-red-500">*</span>
                                </label>
                                <input
                                    id="bug-format-prefix"
                                    type="text"
                                    maxLength={12}
                                    placeholder="BUG"
                                    value={bugFormatForm.data.prefix}
                                    onChange={(e) =>
                                        bugFormatForm.setData(
                                            'prefix',
                                            e.target.value.toUpperCase(),
                                        )
                                    }
                                    className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                                        bugFormatForm.errors.prefix
                                            ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                            : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
                                    }`}
                                />
                                {bugFormatForm.errors.prefix && (
                                    <p className="mt-1 text-xs text-red-600">
                                        {bugFormatForm.errors.prefix}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label
                                    htmlFor="bug-format-separator"
                                    className="block text-sm font-medium text-slate-700"
                                >
                                    Pemisah
                                </label>
                                <select
                                    id="bug-format-separator"
                                    value={bugFormatForm.data.separator}
                                    onChange={(e) =>
                                        bugFormatForm.setData(
                                            'separator',
                                            e.target.value as '-' | '_',
                                        )
                                    }
                                    className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                                >
                                    <option value="-">Strip ( - )</option>
                                    <option value="_">Underscore ( _ )</option>
                                </select>
                                {bugFormatForm.errors.separator && (
                                    <p className="mt-1 text-xs text-red-600">
                                        {bugFormatForm.errors.separator}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label
                                    htmlFor="bug-format-digits"
                                    className="block text-sm font-medium text-slate-700"
                                >
                                    Jumlah Digit Angka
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
                        </div>

                        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-6">
                            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                                <input
                                    type="checkbox"
                                    checked={bugFormatForm.data.include_entity_code}
                                    onChange={(e) =>
                                        bugFormatForm.setData(
                                            'include_entity_code',
                                            e.target.checked,
                                        )
                                    }
                                    className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                                />
                                <span>
                                    {activePlatform === 'website'
                                        ? 'Sertakan kode modul (mis. HR, POS)'
                                        : 'Sertakan kode aplikasi (mis. HMV, RS, CSH)'}
                                </span>
                            </label>

                            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                                <input
                                    type="checkbox"
                                    checked={bugFormatForm.data.include_year}
                                    onChange={(e) =>
                                        bugFormatForm.setData('include_year', e.target.checked)
                                    }
                                    className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                                />
                                <span>Sertakan tahun (contoh: {activeStats.sample_year})</span>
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
                                <span>
                                    Urutkan ulang bug {PLATFORM_LABELS[activePlatform]} mulai dari 1
                                </span>
                            </label>
                        </div>

                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-slate-600">
                                    Contoh hasil ({PLATFORM_LABELS[activePlatform]}):
                                </span>
                                {activeStats.sample_code && (
                                    <>
                                        <span className="rounded bg-white px-2 py-0.5 font-mono text-xs text-slate-500 ring-1 ring-slate-200">
                                            {activeStats.sample_code}
                                        </span>
                                        <span className="text-slate-400">→</span>
                                    </>
                                )}
                                <span className="rounded bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-semibold text-white">
                                    {previewExample}
                                </span>
                            </div>
                            <p className="mt-1.5 text-xs text-slate-500">
                                {activeStats.active_count > 0
                                    ? `${activeStats.active_count} bug aktif ${PLATFORM_LABELS[activePlatform]} akan langsung disesuaikan. Platform lain dan arsip snapshot Report History tidak berubah.`
                                    : `Belum ada bug aktif ${PLATFORM_LABELS[activePlatform]}. Format ini akan digunakan saat bug ${PLATFORM_LABELS[activePlatform]} pertama dibuat.`}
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
                            <span>
                                Terapkan Format {PLATFORM_LABELS[activePlatform]}
                            </span>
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
                title={`Terapkan format kode bug ${PLATFORM_LABELS[activePlatform]}?`}
                description={`Seluruh ${activeStats.active_count} bug aktif pada platform ${PLATFORM_LABELS[activePlatform]} akan diubah kodenya menjadi format seperti "${previewExample}". ${
                    bugFormatForm.data.resequence
                        ? 'Nomor urut akan dirapikan ulang mulai dari 1.'
                        : 'Nomor urut masing-masing bug akan dipertahankan sebisa mungkin.'
                } Bug platform lain dan snapshot lama di Report History tetap tidak berubah.`}
                confirmLabel="Ya, Terapkan"
                cancelLabel="Batal"
                loading={bugFormatForm.processing}
                onConfirm={submitBugCodeFormat}
                onCancel={() => setConfirmFormatOpen(false)}
            />
        </AppShell>
    );
}
