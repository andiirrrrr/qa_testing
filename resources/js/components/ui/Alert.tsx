import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

interface AlertProps {
    variant: 'error' | 'success' | 'info';
    title?: string;
    message: string;
    onDismiss?: () => void;
}

const styles = {
    error: {
        container: 'border-red-200 bg-red-50 text-red-800',
        icon: AlertCircle,
    },
    success: {
        container: 'border-emerald-200 bg-emerald-50 text-emerald-800',
        icon: CheckCircle2,
    },
    info: {
        container: 'border-slate-200 bg-slate-50 text-slate-700',
        icon: Info,
    },
};

export function Alert({ variant, title, message, onDismiss }: AlertProps) {
    const { container, icon: Icon } = styles[variant];

    return (
        <div
            role={variant === 'error' ? 'alert' : 'status'}
            className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm ${container}`}
        >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
                {title && <p className="font-medium">{title}</p>}
                <p className={title ? 'mt-0.5 opacity-90' : ''}>{message}</p>
            </div>
            {onDismiss && (
                <button
                    type="button"
                    onClick={onDismiss}
                    className="rounded p-0.5 opacity-70 transition hover:opacity-100"
                    aria-label="Tutup pesan"
                >
                    <X className="h-4 w-4" />
                </button>
            )}
        </div>
    );
}
