<?php

namespace App\Services\Exporters;

use Illuminate\Support\Str;
use InvalidArgumentException;

class ReportExportManager
{
    public function __construct(
        private readonly PdfExporter $pdfExporter,
        private readonly DocxExporter $docxExporter,
        private readonly XlsxExporter $xlsxExporter,
    ) {}

    /**
     * Generate the requested document format and save it to outputPath.
     *
     * @param  array<string, mixed>  $payload
     */
    public function exportToFile(array $payload, string $outputPath): void
    {
        $format = strtolower((string) ($payload['meta']['export_format'] ?? 'pdf'));

        match ($format) {
            'pdf' => $this->pdfExporter->exportToFile($payload, $outputPath),
            'docx' => $this->docxExporter->exportToFile($payload, $outputPath),
            'xlsx' => $this->xlsxExporter->exportToFile($payload, $outputPath),
            default => throw new InvalidArgumentException("Format export tidak didukung: {$format}"),
        };
    }

    public function buildDownloadFilename(string $reportTitle, string $format): string
    {
        $slug = Str::slug($reportTitle, '_');
        if ($slug === '') {
            $slug = 'qa_bug_report';
        }
        $slug = mb_substr($slug, 0, 80);

        return "{$slug}_".now()->format('Ymd_His').".{$format}";
    }

    public function mimeTypeFor(string $format): string
    {
        return match (strtolower($format)) {
            'pdf' => 'application/pdf',
            'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            default => 'application/octet-stream',
        };
    }
}
