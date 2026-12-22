<?php

namespace App\Http\Controllers;

use App\Models\BugEvidence;
use App\Models\BugReport;
use App\Services\EvidenceService;
use App\Services\SettingsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use InvalidArgumentException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Throwable;

class BugEvidenceController extends Controller
{
    public function __construct(
        private readonly EvidenceService $evidenceService,
        private readonly SettingsService $settingsService,
    ) {}

    public function store(Request $request, BugReport $bugReport): JsonResponse
    {
        $prefs = $this->settingsService->getPreferences($request->user());
        $maxKb = $prefs['max_upload_size_mb'] * 1024;

        $validated = $request->validate([
            'image' => [
                'required',
                'file',
                "max:{$maxKb}",
                'mimes:jpg,jpeg,png,webp,avif',
            ],
            'title' => ['nullable', 'string', 'max:180'],
            'caption' => ['nullable', 'string', 'max:2000'],
        ], [
            'image.required' => 'File gambar wajib dipilih.',
            'image.file' => 'Upload harus berupa file gambar yang valid.',
            'image.max' => "Ukuran file maksimal {$prefs['max_upload_size_mb']} MB.",
            'image.mimes' => 'Format gambar yang didukung: JPG, JPEG, PNG, WebP, dan AVIF.',
        ]);

        try {
            $evidence = $this->evidenceService->store(
                bugReport: $bugReport,
                file: $request->file('image'),
                user: $request->user(),
                title: $validated['title'] ?? null,
                caption: $validated['caption'] ?? null,
            );

            return response()->json([
                'message' => 'Evidence berhasil diunggah.',
                'evidence' => $evidence,
            ], 201);
        } catch (InvalidArgumentException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'errors' => ['image' => [$e->getMessage()]],
            ], 422);
        } catch (Throwable $e) {
            report($e);

            return response()->json([
                'message' => 'Gagal memproses gambar. Pastikan file tidak rusak dan coba lagi.',
            ], 500);
        }
    }

    public function file(BugEvidence $evidence): BinaryFileResponse
    {
        $disk = Storage::disk('local');

        if (! $evidence->file_path || ! $disk->exists($evidence->file_path)) {
            abort(404, 'File evidence tidak ditemukan.');
        }

        $absolutePath = $disk->path($evidence->file_path);

        return response()->file($absolutePath, [
            'Content-Type' => $evidence->mime_type ?: 'application/octet-stream',
            'Cache-Control' => 'private, max-age=3600',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function update(Request $request, BugEvidence $evidence): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:180'],
            'caption' => ['nullable', 'string', 'max:2000'],
        ], [
            'title.required' => 'Judul gambar wajib diisi.',
            'title.max' => 'Judul gambar maksimal 180 karakter.',
        ]);

        $evidence->update([
            'title' => trim($validated['title']),
            'caption' => isset($validated['caption']) && trim($validated['caption']) !== ''
                ? trim($validated['caption'])
                : null,
        ]);

        return response()->json([
            'message' => 'Informasi evidence berhasil diperbarui.',
            'evidence' => $evidence->fresh(),
        ]);
    }

    public function replace(Request $request, BugEvidence $evidence): JsonResponse
    {
        $prefs = $this->settingsService->getPreferences($request->user());
        $maxKb = $prefs['max_upload_size_mb'] * 1024;

        $request->validate([
            'image' => [
                'required',
                'file',
                "max:{$maxKb}",
                'mimes:jpg,jpeg,png,webp,avif',
            ],
        ], [
            'image.required' => 'File gambar pengganti wajib dipilih.',
            'image.max' => "Ukuran file maksimal {$prefs['max_upload_size_mb']} MB.",
            'image.mimes' => 'Format gambar yang didukung: JPG, JPEG, PNG, WebP, dan AVIF.',
        ]);

        try {
            $updated = $this->evidenceService->replaceFile(
                evidence: $evidence,
                file: $request->file('image'),
                user: $request->user(),
            );

            return response()->json([
                'message' => 'Gambar evidence berhasil diganti.',
                'evidence' => $updated,
            ]);
        } catch (InvalidArgumentException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'errors' => ['image' => [$e->getMessage()]],
            ], 422);
        } catch (Throwable $e) {
            report($e);

            return response()->json([
                'message' => 'Gagal mengganti gambar. Pastikan file valid dan coba lagi.',
            ], 500);
        }
    }

    public function reorder(Request $request, BugReport $bugReport): JsonResponse
    {
        $validated = $request->validate([
            'ordered_ids' => ['required', 'array', 'min:1'],
            'ordered_ids.*' => ['integer'],
        ]);

        $this->evidenceService->reorder($bugReport, $validated['ordered_ids']);

        return response()->json([
            'message' => 'Urutan evidence berhasil diperbarui.',
            'evidences' => $bugReport->evidences()->get(),
        ]);
    }

    public function destroy(BugEvidence $evidence): JsonResponse
    {
        $bugReport = $evidence->bugReport;
        $this->evidenceService->delete($evidence);

        return response()->json([
            'message' => 'Evidence berhasil dihapus.',
            'evidences' => $bugReport->evidences()->get(),
        ]);
    }
}
