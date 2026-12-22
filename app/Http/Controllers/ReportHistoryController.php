<?php

namespace App\Http\Controllers;

use App\Models\Application;
use App\Models\QaReport;
use App\Services\Exporters\ReportExportManager;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ReportHistoryController extends Controller
{
    public function __construct(
        private readonly ReportExportManager $exportManager,
    ) {}

    public function index(Request $request): Response
    {
        $search = trim((string) $request->string('search'));
        $format = (string) $request->string('export_format');
        $type = (string) $request->string('report_type');
        $applicationName = trim((string) $request->string('application'));
        $dateFrom = (string) $request->string('date_from');
        $dateTo = (string) $request->string('date_to');

        $reports = QaReport::query()
            ->with('generator:id,name,email')
            ->when(in_array($format, QaReport::EXPORT_FORMATS, true), fn ($q) => $q->where('export_format', $format))
            ->when(in_array($type, QaReport::REPORT_TYPES, true), fn ($q) => $q->where('report_type', $type))
            ->when($dateFrom !== '', fn ($q) => $q->whereDate('generated_at', '>=', $dateFrom))
            ->when($dateTo !== '', fn ($q) => $q->whereDate('generated_at', '<=', $dateTo))
            ->when($applicationName !== '', function ($q) use ($applicationName): void {
                $q->whereJsonContains('snapshot_summary->applications', $applicationName);
            })
            ->when($search !== '', function ($q) use ($search): void {
                $like = '%'.$search.'%';
                $q->where(function ($sub) use ($like): void {
                    $sub->where('report_code', 'like', $like)
                        ->orWhere('report_name', 'like', $like)
                        ->orWhere('original_file_name', 'like', $like);
                });
            })
            ->orderByDesc('generated_at')
            ->orderByDesc('id')
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('ReportHistory/Index', [
            'reports' => $reports,
            'applications' => Application::query()->orderBy('name')->pluck('name')->values(),
            'filters' => [
                'search' => $search,
                'export_format' => in_array($format, QaReport::EXPORT_FORMATS, true) ? $format : '',
                'report_type' => in_array($type, QaReport::REPORT_TYPES, true) ? $type : '',
                'application' => $applicationName,
                'date_from' => $dateFrom,
                'date_to' => $dateTo,
            ],
        ]);
    }

    public function show(QaReport $qaReport): Response
    {
        $qaReport->load('generator:id,name,email');
        $fileExists = $qaReport->file_path && Storage::disk('local')->exists($qaReport->file_path);

        return Inertia::render('ReportHistory/Show', [
            'report' => $qaReport,
            'fileExists' => $fileExists,
        ]);
    }

    public function download(QaReport $qaReport): BinaryFileResponse
    {
        $disk = Storage::disk('local');

        if (! $qaReport->file_path || ! $disk->exists($qaReport->file_path)) {
            abort(404, 'File snapshot laporan tidak ditemukan di storage.');
        }

        return response()->download(
            $disk->path($qaReport->file_path),
            $qaReport->original_file_name,
            [
                'Content-Type' => $this->exportManager->mimeTypeFor($qaReport->export_format),
                'X-Content-Type-Options' => 'nosniff',
            ],
        );
    }

    public function destroy(QaReport $qaReport): RedirectResponse
    {
        $code = $qaReport->report_code;
        $path = $qaReport->file_path;

        $qaReport->delete();

        if ($path && Storage::disk('local')->exists($path)) {
            Storage::disk('local')->delete($path);
        }

        return redirect('/report-history')
            ->with('success', "Snapshot laporan {$code} berhasil dihapus.");
    }
}
