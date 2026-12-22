import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
    open: boolean;
    title: string;
    description?: string;
    maxWidth?: 'md' | 'lg' | 'xl';
    onClose: () => void;
    children: ReactNode;
}

const widthClasses = {
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
};

export function Modal({
    open,
    title,
    description,
    maxWidth = 'lg',
    onClose,
    children,
}: ModalProps) {
    useEffect(() => {
        if (!open) return;
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [open, onClose]);

    if (!open) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/40 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
        >
            <div className={`w-full ${widthClasses[maxWidth]} rounded-xl border border-slate-200 bg-white`}>
                <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
                    <div className="min-w-0">
                        <h2 id="modal-title" className="text-base font-semibold text-slate-900">
                            {title}
                        </h2>
                        {description && (
                            <p className="mt-0.5 text-xs text-slate-500">{description}</p>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                        aria-label="Tutup dialog"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
                <div className="max-h-[80vh] overflow-y-auto p-5">{children}</div>
            </div>
        </div>
    );
}
