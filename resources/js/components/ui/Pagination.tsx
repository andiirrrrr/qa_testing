import { Link } from '@inertiajs/react';
import type { PaginationLink } from '@/types';

interface PaginationProps {
    from: number | null;
    to: number | null;
    total: number;
    links: PaginationLink[];
}

function cleanLabel(label: string): string {
    return label
        .replace('&laquo;', '«')
        .replace('&raquo;', '»')
        .replace('Previous', 'Sebelumnya')
        .replace('Next', 'Berikutnya');
}

export function Pagination({ from, to, total, links }: PaginationProps) {
    if (total === 0 || links.length <= 3) return null;

    return (
        <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 sm:flex-row sm:px-5">
            <p className="text-xs text-slate-500">
                Menampilkan <span className="font-medium text-slate-700">{from ?? 0}</span>–
                <span className="font-medium text-slate-700">{to ?? 0}</span> dari{' '}
                <span className="font-medium text-slate-700">{total}</span> data
            </p>
            <nav className="flex flex-wrap items-center gap-1" aria-label="Paginasi">
                {links.map((link, idx) => {
                    const label = cleanLabel(link.label);
                    if (!link.url) {
                        return (
                            <span
                                key={`${label}-${idx}`}
                                className="rounded-md border border-slate-100 px-2.5 py-1 text-xs text-slate-300"
                            >
                                {label}
                            </span>
                        );
                    }
                    return (
                        <Link
                            key={`${label}-${idx}`}
                            href={link.url}
                            preserveScroll
                            preserveState
                            className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                                link.active
                                    ? 'border-slate-900 bg-slate-900 text-white'
                                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                            }`}
                        >
                            {label}
                        </Link>
                    );
                })}
            </nav>
        </div>
    );
}
