import { useEffect, useRef, useState, type FormEvent } from 'react';
import axios from 'axios';
import { Upload } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Alert } from '@/components/ui/Alert';
import { Spinner } from '@/components/ui/Spinner';
import { formatBytes } from '@/utils/format';
import type { BugEvidenceItem } from '@/types';

interface EvidenceEditModalProps {
    evidence: BugEvidenceItem | null;
    maxUploadSizeMb: number;
    onClose: () => void;
    onUpdated: (updated: BugEvidenceItem) => void;
}

export function EvidenceEditModal({
    evidence,
    maxUploadSizeMb,
    onClose,
    onUpdated,
}: EvidenceEditModalProps) {
    const [title, setTitle] = useState('');
    const [caption, setCaption] = useState('');
    const [saving, setSaving] = useState(false);
    const [replacing, setReplacing] = useState(false);
    const [replaceProgress, setReplaceProgress] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
        if (!evidence) return;
        setTitle(evidence.title);
        setCaption(evidence.caption ?? '');
        setError(null);
        setReplaceProgress(0);
    }, [evidence]);

    async function handleSaveMeta(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!evidence) return;

        if (!title.trim()) {
            setError('Judul gambar wajib diisi.');
            return;
        }

        setSaving(true);
        setError(null);
        try {
            const { data } = await axios.put<{ evidence: BugEvidenceItem }>(
                `/evidences/${evidence.id}`,
                {
                    title: title.trim(),
                    caption: caption.trim(),
                },
            );
            onUpdated(data.evidence);
            onClose();
        } catch (err) {
            if (axios.isAxiosError(err)) {
                const msg =
                    err.response?.data?.errors?.title?.[0] ||
                    err.response?.data?.message ||
                    'Gagal memperbarui informasi evidence.';
                setError(msg);
            } else {
                setError('Gagal memperbarui informasi evidence.');
            }
        } finally {
            setSaving(false);
        }
    }

    async function handleReplaceFile(file: File | undefined) {
        if (!file || !evidence) return;

        if (file.size > maxUploadSizeMb * 1024 * 1024) {
            setError(`Ukuran file melebihi batas ${maxUploadSizeMb} MB.`);
            return;
        }

        setReplacing(true);
        setReplaceProgress(0);
        setError(null);

        const formData = new FormData();
        formData.append('image', file);

        try {
            const { data } = await axios.post<{ evidence: BugEvidenceItem }>(
                `/evidences/${evidence.id}/replace`,
                formData,
                {
                    headers: { 'Content-Type': 'multipart/form-data' },
                    onUploadProgress: (progressEvent) => {
                        if (progressEvent.total) {
                            setReplaceProgress(
                                Math.round((progressEvent.loaded * 100) / progressEvent.total),
                            );
                        }
                    },
                },
            );
            onUpdated(data.evidence);
        } catch (err) {
            if (axios.isAxiosError(err)) {
                const msg =
                    err.response?.data?.errors?.image?.[0] ||
                    err.response?.data?.message ||
                    'Gagal mengganti gambar.';
                setError(msg);
            } else {
                setError('Gagal mengganti gambar.');
            }
        } finally {
            setReplacing(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    }

    return (
        <Modal
            open={evidence !== null}
            title={evidence ? `Edit ${evidence.image_number}` : 'Edit Evidence'}
            description="Ubah judul, caption, atau ganti file gambar dengan tetap mempertahankan urutan."
            maxWidth="lg"
            onClose={onClose}
        >
            {evidence && (
                <div className="space-y-5">
                    {error && <Alert variant="error" message={error} />}

                    <div className="flex items-start gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                        <img
                            src={evidence.image_url}
                            alt={evidence.title}
                            className="h-24 w-32 shrink-0 rounded-md border border-slate-200 bg-white object-contain"
                        />
                        <div className="min-w-0 flex-1 space-y-1.5 text-xs text-slate-600">
                            <p className="truncate font-medium text-slate-900">
                                {evidence.original_file_name}
                            </p>
                            <p>
                                {evidence.width}×{evidence.height} px ·{' '}
                                {evidence.original_format.toUpperCase()} →{' '}
                                {evidence.stored_format.toUpperCase()}
                            </p>
                            <p>
                                Ukuran: {formatBytes(evidence.original_size)} →{' '}
                                {formatBytes(evidence.compressed_size)}
                            </p>

                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/avif"
                                className="hidden"
                                onChange={(e) => void handleReplaceFile(e.target.files?.[0])}
                            />
                            <button
                                type="button"
                                disabled={replacing}
                                onClick={() => fileInputRef.current?.click()}
                                className="mt-1 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                            >
                                {replacing ? (
                                    <Spinner className="h-3.5 w-3.5" />
                                ) : (
                                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                <span>
                                    {replacing
                                        ? `Mengganti (${replaceProgress}%)...`
                                        : 'Ganti Gambar'}
                                </span>
                            </button>
                        </div>
                    </div>

                    <form onSubmit={handleSaveMeta} className="space-y-4">
                        <div>
                            <label
                                htmlFor="ev-title"
                                className="block text-sm font-medium text-slate-700"
                            >
                                Judul Gambar <span className="text-red-500">*</span>
                            </label>
                            <input
                                id="ev-title"
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="Contoh: Error Message saat Klik Save"
                                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="ev-caption"
                                className="block text-sm font-medium text-slate-700"
                            >
                                Caption{' '}
                                <span className="text-xs font-normal text-slate-400">
                                    (opsional)
                                </span>
                            </label>
                            <textarea
                                id="ev-caption"
                                rows={3}
                                value={caption}
                                onChange={(e) => setCaption(e.target.value)}
                                placeholder="Jelaskan kondisi yang tampak pada screenshot ini..."
                                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                            />
                        </div>

                        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                            <button
                                type="button"
                                disabled={saving || replacing}
                                onClick={onClose}
                                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={saving || replacing}
                                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
                            >
                                {saving && <Spinner className="h-4 w-4 text-white" />}
                                <span>Simpan</span>
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </Modal>
    );
}
