import { useEffect, type FormEvent } from 'react';
import { useForm } from '@inertiajs/react';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import type { ApplicationItem, ModuleOption } from '@/types';

interface ApplicationFormModalProps {
    open: boolean;
    application: ApplicationItem | null;
    modules: ModuleOption[];
    defaultModuleId?: number;
    lockModule?: boolean;
    onClose: () => void;
}

export function ApplicationFormModal({
    open,
    application,
    modules,
    defaultModuleId,
    lockModule = false,
    onClose,
}: ApplicationFormModalProps) {
    const isEditing = application !== null;

    const { data, setData, post, put, processing, errors, clearErrors } = useForm<{
        module_id: string;
        code: string;
        name: string;
        website_url: string;
        description: string;
        notes: string;
    }>({
        module_id: '',
        code: '',
        name: '',
        website_url: '',
        description: '',
        notes: '',
    });

    useEffect(() => {
        if (!open) return;
        clearErrors();
        setData({
            module_id: application
                ? String(application.module_id)
                : defaultModuleId
                  ? String(defaultModuleId)
                  : modules[0]
                    ? String(modules[0].id)
                    : '',
            code: application?.code ?? '',
            name: application?.name ?? '',
            website_url: application?.website_url ?? '',
            description: application?.description ?? '',
            notes: application?.notes ?? '',
        });
    }, [open, application, defaultModuleId]);

    function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (isEditing && application) {
            put(`/applications/${application.id}`, {
                preserveScroll: true,
                onSuccess: () => onClose(),
            });
        } else {
            post('/applications', {
                preserveScroll: true,
                onSuccess: () => onClose(),
            });
        }
    }

    return (
        <Modal
            open={open}
            title={isEditing ? 'Edit Aplikasi' : 'Tambah Aplikasi'}
            description="Pilih modul terlebih dahulu, lalu catat informasi aplikasi yang digunakan (contoh: Risiiv, Cash)."
            maxWidth="lg"
            onClose={onClose}
        >
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div>
                    <label
                        htmlFor="app-module"
                        className="block text-sm font-medium text-slate-700"
                    >
                        Modul <span className="text-red-500">*</span>
                    </label>
                    <select
                        id="app-module"
                        disabled={lockModule}
                        value={data.module_id}
                        onChange={(e) => setData('module_id', e.target.value)}
                        className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 disabled:bg-slate-50 disabled:text-slate-500 ${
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

                <div className="grid gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                        <label
                            htmlFor="app-name"
                            className="block text-sm font-medium text-slate-700"
                        >
                            Nama Aplikasi <span className="text-red-500">*</span>
                        </label>
                        <input
                            id="app-name"
                            type="text"
                            placeholder="Contoh: Risiiv, Cash"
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
                            htmlFor="app-code"
                            className="block text-sm font-medium text-slate-700"
                        >
                            Kode{' '}
                            <span className="text-xs font-normal text-slate-400">(opsional)</span>
                        </label>
                        <input
                            id="app-code"
                            type="text"
                            placeholder="RS-01"
                            value={data.code}
                            onChange={(e) => setData('code', e.target.value.toUpperCase())}
                            className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                                errors.code
                                    ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                    : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
                            }`}
                        />
                        {errors.code && (
                            <p className="mt-1 text-xs text-red-600">{errors.code}</p>
                        )}
                    </div>
                </div>

                <div>
                    <label
                        htmlFor="app-url"
                        className="block text-sm font-medium text-slate-700"
                    >
                        Website URL{' '}
                        <span className="text-xs font-normal text-slate-400">(opsional)</span>
                    </label>
                    <input
                        id="app-url"
                        type="url"
                        placeholder="https://app.example.com"
                        value={data.website_url}
                        onChange={(e) => setData('website_url', e.target.value)}
                        className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                            errors.website_url
                                ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
                        }`}
                    />
                    {errors.website_url && (
                        <p className="mt-1 text-xs text-red-600">{errors.website_url}</p>
                    )}
                </div>

                <div>
                    <label
                        htmlFor="app-description"
                        className="block text-sm font-medium text-slate-700"
                    >
                        Deskripsi{' '}
                        <span className="text-xs font-normal text-slate-400">(opsional)</span>
                    </label>
                    <textarea
                        id="app-description"
                        rows={3}
                        placeholder="Ringkasan fungsi utama aplikasi..."
                        value={data.description}
                        onChange={(e) => setData('description', e.target.value)}
                        className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                    />
                    {errors.description && (
                        <p className="mt-1 text-xs text-red-600">{errors.description}</p>
                    )}
                </div>

                <div>
                    <label
                        htmlFor="app-notes"
                        className="block text-sm font-medium text-slate-700"
                    >
                        Catatan{' '}
                        <span className="text-xs font-normal text-slate-400">(opsional)</span>
                    </label>
                    <textarea
                        id="app-notes"
                        rows={2}
                        placeholder="Catatan khusus terkait lingkungan atau cakupan pengujian..."
                        value={data.notes}
                        onChange={(e) => setData('notes', e.target.value)}
                        className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                    />
                    {errors.notes && (
                        <p className="mt-1 text-xs text-red-600">{errors.notes}</p>
                    )}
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
                        <span>{isEditing ? 'Simpan Perubahan' : 'Simpan Aplikasi'}</span>
                    </button>
                </div>
            </form>
        </Modal>
    );
}
