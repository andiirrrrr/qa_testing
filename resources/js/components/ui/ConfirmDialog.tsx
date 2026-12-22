import { useEffect } from 'react';
import { X } from 'lucide-react';
import { Spinner } from './Spinner';

interface ConfirmDialogProps {
    open: boolean;
    title: string;
    description: string;
    confirmLabel?: string;
    cancelLabel?: string;
    variant?: 'danger' | 'primary';
    loading?: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}

export function ConfirmDialog({
    open,
    title,
    description,
    confirmLabel = 'Konfirmasi',
    cancelLabel = 'Batal',
    variant = 'primary',
    loading = false,
    onConfirm,
    onCancel,
}: ConfirmDialogProps) {
    useEffect(() => {
        if (!open) return;
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !loading) onCancel();
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [open, loading, onCancel]);

    if (!open) return null;

    const confirmClass =
        variant === 'danger'
            ? 'bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500'
            : 'bg-brand-600 text-white hover:bg-brand-700 focus-visible:ring-brand-500';

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
        >
            <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-start justify-between gap-4">
                    <h2 id="confirm-dialog-title" className="text-base font-semibold text-slate-900">
                        {title}
                    </h2>
                    <button
                        type="button"
                        disabled={loading}
                        onClick={onCancel}
                        className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                        aria-label="Tutup dialog"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>

                <div className="mt-5 flex items-center justify-end gap-2.5">
                    <button
                        type="button"
                        disabled={loading}
                        onClick={onCancel}
                        className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                        {cancelLabel}
                    </button>
                    <button
                        type="button"
                        disabled={loading}
                        onClick={onConfirm}
                        className={`inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-60 ${confirmClass}`}
                    >
                        {loading && <Spinner className="h-4 w-4 text-white" />}
                        {confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}
