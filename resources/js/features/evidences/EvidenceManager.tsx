import { useRef, useState, type DragEvent } from 'react';
import axios from 'axios';
import {
    DndContext,
    KeyboardSensor,
    PointerSensor,
    closestCenter,
    useSensor,
    useSensors,
    type DragEndEvent,
} from '@dnd-kit/core';
import {
    SortableContext,
    arrayMove,
    rectSortingStrategy,
    sortableKeyboardCoordinates,
    useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    Eye,
    GripVertical,
    Image as ImageIcon,
    Pencil,
    RotateCcw,
    Trash2,
    Upload,
    X,
} from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Spinner } from '@/components/ui/Spinner';
import { EvidenceEditModal } from '@/features/evidences/EvidenceEditModal';
import { EvidenceLightbox } from '@/features/evidences/EvidenceLightbox';
import { formatBytes, formatCompressionDelta } from '@/utils/format';
import type { BugEvidenceItem, UserPreferences } from '@/types';

interface UploadQueueItem {
    uid: string;
    file: File;
    progress: number;
    status: 'queued' | 'uploading' | 'done' | 'error';
    error?: string;
}

interface SortableEvidenceCardProps {
    evidence: BugEvidenceItem;
    index: number;
    total: number;
    onPreview: () => void;
    onEdit: () => void;
    onMove: (direction: -1 | 1) => void;
    onDelete: () => void;
}

function SortableEvidenceCard({
    evidence,
    index,
    total,
    onPreview,
    onEdit,
    onMove,
    onDelete,
}: SortableEvidenceCardProps) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
        id: evidence.id,
    });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
    };

    const imageNumber = `Gambar ${String(index + 1).padStart(2, '0')}`;
    const wasOptimized = evidence.optimization_status === 'completed';

    return (
        <article
            ref={setNodeRef}
            style={style}
            className={`group flex flex-col overflow-hidden rounded-xl border bg-white ${
                isDragging ? 'z-20 border-brand-400 shadow-md' : 'border-slate-200'
            }`}
        >
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-2.5 py-2">
                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        className="cursor-grab rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-600 active:cursor-grabbing"
                        title="Geser untuk ubah urutan"
                        aria-label={`Geser ${imageNumber}`}
                        {...attributes}
                        {...listeners}
                    >
                        <GripVertical className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-medium text-white">
                        {imageNumber}
                    </span>
                </div>

                <div className="flex items-center gap-0.5">
                    <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => onMove(-1)}
                        className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-30"
                        title="Geser ke kiri"
                        aria-label={`Geser ${imageNumber} ke kiri`}
                    >
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                        type="button"
                        disabled={index === total - 1}
                        onClick={() => onMove(1)}
                        className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-30"
                        title="Geser ke kanan"
                        aria-label={`Geser ${imageNumber} ke kanan`}
                    >
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                </div>
            </div>

            {/* Thumbnail */}
            <button
                type="button"
                onClick={onPreview}
                className="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-slate-100"
                aria-label={`Preview ${imageNumber}: ${evidence.title}`}
            >
                <img
                    src={evidence.image_url}
                    alt={evidence.title}
                    loading="lazy"
                    className="h-full w-full object-contain transition group-hover:scale-[1.02]"
                />
            </button>

            {/* Metadata & Caption */}
            <div className="flex flex-1 flex-col p-3">
                <h4 className="truncate text-sm font-medium text-slate-900" title={evidence.title}>
                    {evidence.title}
                </h4>
                <p className="mt-0.5 line-clamp-2 min-h-[2rem] text-xs text-slate-500">
                    {evidence.caption || 'Belum ada caption.'}
                </p>

                <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                    <span className="tabular-nums">
                        {evidence.width}×{evidence.height}
                    </span>
                    <span>·</span>
                    <span className="font-mono uppercase">
                        {evidence.original_format}
                        {evidence.original_format !== evidence.stored_format
                            ? `→${evidence.stored_format}`
                            : ''}
                    </span>
                    <span>·</span>
                    <span className="tabular-nums">
                        {formatBytes(evidence.compressed_size)}
                        {wasOptimized && (
                            <span className="ml-1 font-medium text-emerald-700">
                                ({formatCompressionDelta(evidence.original_size, evidence.compressed_size)})
                            </span>
                        )}
                    </span>
                </div>

                {/* Actions */}
                <div className="mt-3 flex items-center justify-end gap-1">
                    <button
                        type="button"
                        onClick={onPreview}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Preview</span>
                    </button>
                    <button
                        type="button"
                        onClick={onEdit}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                    </button>
                    <button
                        type="button"
                        onClick={onDelete}
                        className="rounded-md border border-slate-200 bg-white p-1 text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                        title="Hapus evidence"
                        aria-label={`Hapus ${imageNumber}`}
                    >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                </div>
            </div>
        </article>
    );
}

interface EvidenceManagerProps {
    bugReportId: number;
    initialEvidences: BugEvidenceItem[];
    uploadSettings: Required<UserPreferences>;
}

let queueCounter = 1;

export function EvidenceManager({
    bugReportId,
    initialEvidences,
    uploadSettings,
}: EvidenceManagerProps) {
    const [evidences, setEvidences] = useState<BugEvidenceItem[]>(initialEvidences);
    const [queue, setQueue] = useState<UploadQueueItem[]>([]);
    const [dragOver, setDragOver] = useState(false);
    const [feedback, setFeedback] = useState<{
        variant: 'success' | 'error';
        message: string;
    } | null>(null);
    const [reordering, setReordering] = useState(false);

    const [previewIndex, setPreviewIndex] = useState<number | null>(null);
    const [editingItem, setEditingItem] = useState<BugEvidenceItem | null>(null);
    const [deletingItem, setDeletingItem] = useState<BugEvidenceItem | null>(null);
    const [deleteLoading, setDeleteLoading] = useState(false);

    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
    );

    async function uploadSingle(item: UploadQueueItem) {
        if (item.file.size > uploadSettings.max_upload_size_mb * 1024 * 1024) {
            setQueue((prev) =>
                prev.map((q) =>
                    q.uid === item.uid
                        ? {
                              ...q,
                              status: 'error',
                              error: `Ukuran file melebihi batas ${uploadSettings.max_upload_size_mb} MB.`,
                          }
                        : q,
                ),
            );
            return;
        }

        setQueue((prev) =>
            prev.map((q) =>
                q.uid === item.uid ? { ...q, status: 'uploading', progress: 0, error: undefined } : q,
            ),
        );

        const formData = new FormData();
        formData.append('image', item.file);

        try {
            const { data } = await axios.post<{ evidence: BugEvidenceItem }>(
                `/bug-reports/${bugReportId}/evidences`,
                formData,
                {
                    headers: { 'Content-Type': 'multipart/form-data' },
                    onUploadProgress: (progressEvent) => {
                        if (progressEvent.total) {
                            const pct = Math.round(
                                (progressEvent.loaded * 100) / progressEvent.total,
                            );
                            setQueue((prev) =>
                                prev.map((q) => (q.uid === item.uid ? { ...q, progress: pct } : q)),
                            );
                        }
                    },
                },
            );

            setEvidences((prev) => [...prev, data.evidence]);
            setQueue((prev) =>
                prev.map((q) =>
                    q.uid === item.uid ? { ...q, status: 'done', progress: 100 } : q,
                ),
            );
        } catch (err) {
            let errorMessage = 'Upload gagal. Silakan coba lagi.';
            if (axios.isAxiosError(err)) {
                errorMessage =
                    err.response?.data?.errors?.image?.[0] ||
                    err.response?.data?.message ||
                    errorMessage;
            }
            setQueue((prev) =>
                prev.map((q) =>
                    q.uid === item.uid ? { ...q, status: 'error', error: errorMessage } : q,
                ),
            );
        }
    }

    async function enqueueFiles(fileList: FileList | File[]) {
        const files = Array.from(fileList);
        if (files.length === 0) return;

        setFeedback(null);

        const newItems: UploadQueueItem[] = files.map((file) => ({
            uid: `upload-${Date.now()}-${queueCounter++}`,
            file,
            progress: 0,
            status: 'queued',
        }));

        setQueue((prev) => [...newItems, ...prev]);

        // Upload sequentially per file so large batches never hit PHP max_file_uploads
        for (const item of newItems) {
            await uploadSingle(item);
        }
    }

    function handleDropZone(e: DragEvent<HTMLDivElement>) {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            void enqueueFiles(e.dataTransfer.files);
        }
    }

    async function persistOrder(nextList: BugEvidenceItem[], previousList: BugEvidenceItem[]) {
        setEvidences(nextList);
        setReordering(true);
        setFeedback(null);
        try {
            const { data } = await axios.put<{ evidences: BugEvidenceItem[] }>(
                `/bug-reports/${bugReportId}/evidences/reorder`,
                { ordered_ids: nextList.map((e) => e.id) },
            );
            setEvidences(data.evidences);
        } catch {
            setEvidences(previousList);
            setFeedback({ variant: 'error', message: 'Gagal menyimpan urutan evidence.' });
        } finally {
            setReordering(false);
        }
    }

    function handleDragEnd(event: DragEndEvent) {
        const { active, over } = event;
        if (!over || active.id === over.id) return;
        const oldIndex = evidences.findIndex((e) => e.id === active.id);
        const newIndex = evidences.findIndex((e) => e.id === over.id);
        if (oldIndex === -1 || newIndex === -1) return;
        const nextList = arrayMove(evidences, oldIndex, newIndex);
        void persistOrder(nextList, evidences);
    }

    function handleMove(index: number, direction: -1 | 1) {
        const target = index + direction;
        if (target < 0 || target >= evidences.length) return;
        const nextList = arrayMove(evidences, index, target);
        void persistOrder(nextList, evidences);
    }

    async function confirmDelete() {
        if (!deletingItem) return;
        setDeleteLoading(true);
        setFeedback(null);
        try {
            const { data } = await axios.delete<{ evidences: BugEvidenceItem[] }>(
                `/evidences/${deletingItem.id}`,
            );
            setEvidences(data.evidences);
            setFeedback({ variant: 'success', message: 'Evidence berhasil dihapus.' });
        } catch {
            setFeedback({ variant: 'error', message: 'Gagal menghapus evidence.' });
        } finally {
            setDeleteLoading(false);
            setDeletingItem(null);
        }
    }

    const activeQueueCount = queue.filter(
        (q) => q.status === 'queued' || q.status === 'uploading',
    ).length;

    return (
        <section className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h3 className="text-base font-semibold text-slate-900">
                        Evidence / Screenshots ({evidences.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                        Upload banyak gambar sekaligus, geser kartu untuk mengubah urutan (penomoran{' '}
                        <span className="font-medium text-slate-700">Gambar 01, 02...</span>{' '}
                        otomatis mengikuti urutan). Disimpan aman di private storage.
                    </p>
                </div>
                {reordering && <Spinner className="h-4 w-4 text-slate-500" label="Menyimpan urutan..." />}
            </div>

            {feedback && (
                <Alert
                    variant={feedback.variant}
                    message={feedback.message}
                    onDismiss={() => setFeedback(null)}
                />
            )}

            {/* Drop Zone */}
            <div
                onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDropZone}
                className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-7 text-center transition ${
                    dragOver
                        ? 'border-brand-500 bg-brand-50/50'
                        : 'border-slate-300 bg-white hover:border-slate-400'
                }`}
            >
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600">
                    <Upload className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="mt-2.5 text-sm font-medium text-slate-900">
                    Tarik &amp; lepas screenshot di sini, atau pilih file
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                    JPG, JPEG, PNG, WebP, AVIF · Maks {uploadSettings.max_upload_size_mb} MB/file ·
                    Optimasi WebP (kualitas {uploadSettings.webp_quality}, maks{' '}
                    {uploadSettings.max_image_dimension} px)
                </p>
                <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    className="hidden"
                    onChange={(e) => {
                        if (e.target.files) void enqueueFiles(e.target.files);
                        e.target.value = '';
                    }}
                />
                <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-slate-800"
                >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pilih Gambar</span>
                </button>
            </div>

            {/* Upload Queue */}
            {queue.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                    <div className="flex items-center justify-between gap-2 pb-2">
                        <p className="text-xs font-semibold text-slate-700">
                            Antrean Upload ({queue.length})
                            {activeQueueCount > 0 ? ` — ${activeQueueCount} sedang diproses` : ''}
                        </p>
                        {activeQueueCount === 0 && (
                            <button
                                type="button"
                                onClick={() => setQueue([])}
                                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
                            >
                                <X className="h-3.5 w-3.5" />
                                <span>Bersihkan</span>
                            </button>
                        )}
                    </div>

                    <ul className="max-h-48 divide-y divide-slate-100 overflow-y-auto text-xs">
                        {queue.map((item) => (
                            <li key={item.uid} className="py-2">
                                <div className="flex items-center justify-between gap-3">
                                    <span className="truncate font-medium text-slate-700">
                                        {item.file.name}{' '}
                                        <span className="font-normal text-slate-400">
                                            ({formatBytes(item.file.size)})
                                        </span>
                                    </span>

                                    <div className="flex shrink-0 items-center gap-2">
                                        {item.status === 'done' && (
                                            <span className="inline-flex items-center gap-1 text-emerald-700">
                                                <CheckCircle2 className="h-3.5 w-3.5" />
                                                Selesai
                                            </span>
                                        )}
                                        {item.status === 'uploading' && (
                                            <span className="tabular-nums text-brand-600">
                                                {item.progress}%
                                            </span>
                                        )}
                                        {item.status === 'queued' && (
                                            <span className="text-slate-400">Menunggu</span>
                                        )}
                                        {item.status === 'error' && (
                                            <button
                                                type="button"
                                                onClick={() => void uploadSingle(item)}
                                                className="inline-flex items-center gap-1 font-medium text-red-600 hover:underline"
                                            >
                                                <RotateCcw className="h-3 w-3" />
                                                Coba Lagi
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {item.status === 'uploading' && (
                                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                                        <div
                                            className="h-full bg-brand-600 transition-all"
                                            style={{ width: `${item.progress}%` }}
                                        />
                                    </div>
                                )}
                                {item.error && (
                                    <p className="mt-1 text-[11px] text-red-600">{item.error}</p>
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {/* Evidence Grid */}
            {evidences.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white px-6 py-10 text-center">
                    <ImageIcon className="h-7 w-7 text-slate-300" aria-hidden="true" />
                    <p className="mt-2 text-sm font-medium text-slate-700">
                        Belum ada screenshot untuk bug ini
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                        Unggah gambar kondisi sebelum, saat, dan sesudah bug terjadi.
                    </p>
                </div>
            ) : (
                <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEnd}
                >
                    <SortableContext
                        items={evidences.map((e) => e.id)}
                        strategy={rectSortingStrategy}
                    >
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {evidences.map((ev, index) => (
                                <SortableEvidenceCard
                                    key={ev.id}
                                    evidence={ev}
                                    index={index}
                                    total={evidences.length}
                                    onPreview={() => setPreviewIndex(index)}
                                    onEdit={() => setEditingItem(ev)}
                                    onMove={(dir) => handleMove(index, dir)}
                                    onDelete={() => setDeletingItem(ev)}
                                />
                            ))}
                        </div>
                    </SortableContext>
                </DndContext>
            )}

            <EvidenceLightbox
                evidences={evidences}
                activeIndex={previewIndex}
                onClose={() => setPreviewIndex(null)}
                onNavigate={setPreviewIndex}
            />

            <EvidenceEditModal
                evidence={editingItem}
                maxUploadSizeMb={uploadSettings.max_upload_size_mb}
                onClose={() => setEditingItem(null)}
                onUpdated={(updated) => {
                    setEvidences((prev) =>
                        prev.map((item) => (item.id === updated.id ? updated : item)),
                    );
                    setEditingItem((curr) => (curr && curr.id === updated.id ? updated : curr));
                }}
            />

            <ConfirmDialog
                open={deletingItem !== null}
                title="Hapus evidence?"
                description={`"${deletingItem?.image_number ?? ''} — ${deletingItem?.title ?? ''}" beserta file gambarnya akan dihapus permanen dari penyimpanan.`}
                confirmLabel="Ya, Hapus"
                cancelLabel="Batal"
                variant="danger"
                loading={deleteLoading}
                onConfirm={() => void confirmDelete()}
                onCancel={() => setDeletingItem(null)}
            />
        </section>
    );
}
