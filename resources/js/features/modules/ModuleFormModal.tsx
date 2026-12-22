import { useEffect, type FormEvent } from 'react';
import { useForm } from '@inertiajs/react';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import type { ModuleItem } from '@/types';

interface ModuleFormModalProps {
    open: boolean;
    moduleItem: ModuleItem | null;
    onClose: () => void;
}

export function ModuleFormModal({ open, moduleItem, onClose }: ModuleFormModalProps) {
    const isEditing = moduleItem !== null;

    const { data, setData, post, put, processing, errors, clearErrors } = useForm({
        code: '',
        name: '',
        description: '',
        notes: '',
    });

    useEffect(() => {
        if (!open) return;
        clearErrors();
        setData({
            code: moduleItem?.code ?? '',
            name: moduleItem?.name ?? '',
            description: moduleItem?.description ?? '',
            notes: moduleItem?.notes ?? '',
        });
    }, [open, moduleItem]);

    function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (isEditing && moduleItem) {
            put(`/modules/${moduleItem.id}`, {
                preserveScroll: true,
                onSuccess: () => onClose(),
            });
        } else {
            post('/modules', {
                preserveScroll: true,
                onSuccess: () => onClose(),
            });
        }
    }

    return (
        <Modal
            open={open}
            title={isEditing ? 'Edit Modul' : 'Tambah Modul'}
            description="Buat modul ERP utama (contoh: POS, Finance & Accounting, Inventory)."
            maxWidth="lg"
            onClose={onClose}
        >
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div className="grid gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                        <label
                            htmlFor="module-name"
                            className="block text-sm font-medium text-slate-700"
                        >
                            Nama Modul <span className="text-red-500">*</span>
                        </label>
                        <input
                            id="module-name"
                            type="text"
                            placeholder="Contoh: POS, Finance & Accounting, Inventory"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                                errors.name
                                    ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                    : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
                            }`}
                        />
                        {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
                    </div>

                    <div>
                        <label
                            htmlFor="module-code"
                            className="block text-sm font-medium text-slate-700"
                        >
                            Kode{' '}
                            <span className="text-xs font-normal text-slate-400">(opsional)</span>
                        </label>
                        <input
                            id="module-code"
                            type="text"
                            maxLength={20}
                            placeholder="HR, POS, FA"
                            value={data.code}
                            onChange={(e) => setData('code', e.target.value.toUpperCase())}
                            className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                                errors.code
                                    ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                    : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
                            }`}
                        />
                        {errors.code && <p className="mt-1 text-xs text-red-600">{errors.code}</p>}
                    </div>
                </div>

                <div>
                    <label
                        htmlFor="module-description"
                        className="block text-sm font-medium text-slate-700"
                    >
                        Deskripsi{' '}
                        <span className="text-xs font-normal text-slate-400">(opsional)</span>
                    </label>
                    <textarea
                        id="module-description"
                        rows={3}
                        placeholder="Ringkasan cakupan bisnis modul ini..."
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
                        htmlFor="module-notes"
                        className="block text-sm font-medium text-slate-700"
                    >
                        Catatan{' '}
                        <span className="text-xs font-normal text-slate-400">(opsional)</span>
                    </label>
                    <textarea
                        id="module-notes"
                        rows={2}
                        placeholder="Catatan tambahan terkait pengujian modul..."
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
                        <span>{isEditing ? 'Simpan Perubahan' : 'Simpan Modul'}</span>
                    </button>
                </div>
            </form>
        </Modal>
    );
}
