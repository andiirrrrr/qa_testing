import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { formatBytes, formatCompressionDelta } from '@/utils/format';
import type { BugEvidenceItem } from '@/types';

interface EvidenceLightboxProps {
    evidences: BugEvidenceItem[];
    activeIndex: number | null;
    onClose: () => void;
    onNavigate: (index: number) => void;
}

export function EvidenceLightbox({
    evidences,
    activeIndex,
    onClose,
    onNavigate,
}: EvidenceLightboxProps) {
    const item = activeIndex !== null ? evidences[activeIndex] : null;

    useEffect(() => {
        if (activeIndex === null) return;
        function handleKey(e: KeyboardEvent) {
            if (e.key === 'Escape') onClose();
            if (e.key === 'ArrowLeft' && activeIndex !== null && activeIndex > 0) {
                onNavigate(activeIndex - 1);
            }
            if (
                e.key === 'ArrowRight' &&
                activeIndex !== null &&
                activeIndex < evidences.length - 1
            ) {
                onNavigate(activeIndex + 1);
            }
        }
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [activeIndex, evidences.length, onClose, onNavigate]);

    if (activeIndex === null || !item) return null;

    const imageNumber = `Gambar ${String(activeIndex + 1).padStart(2, '0')}`;

    return (
        <div
            className="fixed inset-0 z-50 flex flex-col bg-slate-950/90 p-4 text-white"
            role="dialog"
            aria-modal="true"
            aria-label={`Preview ${imageNumber}`}
        >
            {/* Header */}
            <div className="flex items-center justify-between gap-4 pb-3">
                <div className="min-w-0">
                    <div className="flex items-center gap-2">
                        <span className="rounded bg-white/15 px-2 py-0.5 font-mono text-xs font-medium">
                            {imageNumber}
                        </span>
                        <h3 className="truncate text-sm font-semibold">{item.title}</h3>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-300">
                        {item.width}×{item.height} px · {item.original_format.toUpperCase()} →{' '}
                        {item.stored_format.toUpperCase()} · {formatBytes(item.original_size)} →{' '}
                        {formatBytes(item.compressed_size)} (
                        {formatCompressionDelta(item.original_size, item.compressed_size)})
                    </p>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    className="rounded-lg bg-white/10 p-2 text-white transition hover:bg-white/20"
                    aria-label="Tutup preview"
                >
                    <X className="h-5 w-5" />
                </button>
            </div>

            {/* Image Stage */}
            <div className="relative flex min-h-0 flex-1 items-center justify-center">
                {activeIndex > 0 && (
                    <button
                        type="button"
                        onClick={() => onNavigate(activeIndex - 1)}
                        className="absolute left-2 rounded-full bg-black/50 p-2.5 text-white transition hover:bg-black/75"
                        aria-label="Gambar sebelumnya"
                    >
                        <ChevronLeft className="h-5 w-5" />
                    </button>
                )}

                <img
                    src={item.image_url}
                    alt={item.title}
                    className="max-h-full max-w-full rounded-lg object-contain"
                />

                {activeIndex < evidences.length - 1 && (
                    <button
                        type="button"
                        onClick={() => onNavigate(activeIndex + 1)}
                        className="absolute right-2 rounded-full bg-black/50 p-2.5 text-white transition hover:bg-black/75"
                        aria-label="Gambar berikutnya"
                    >
                        <ChevronRight className="h-5 w-5" />
                    </button>
                )}
            </div>

            {/* Caption Footer */}
            <div className="mx-auto max-w-3xl pt-3 text-center">
                {item.caption ? (
                    <p className="text-sm text-slate-200">{item.caption}</p>
                ) : (
                    <p className="text-xs text-slate-400">Tidak ada caption.</p>
                )}
                <p className="mt-1 text-[11px] text-slate-400">
                    {activeIndex + 1} / {evidences.length} · File asli: {item.original_file_name}
                </p>
            </div>
        </div>
    );
}
