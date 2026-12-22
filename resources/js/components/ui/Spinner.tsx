import { Loader2 } from 'lucide-react';

interface SpinnerProps {
    className?: string;
    label?: string;
}

export function Spinner({ className = 'h-5 w-5', label }: SpinnerProps) {
    return (
        <span className="inline-flex items-center gap-2 text-slate-600" role="status">
            <Loader2 className={`animate-spin ${className}`} aria-hidden="true" />
            {label ? (
                <span className="text-sm">{label}</span>
            ) : (
                <span className="sr-only">Memuat...</span>
            )}
        </span>
    );
}
