<?php

namespace App\Services\Exporters;

use Mpdf\Mpdf;
use Mpdf\Output\Destination;

class PdfExporter
{
    public function __construct(
        private readonly EvidenceImageResolver $imageResolver,
    ) {}

    /**
     * Render a professional, dynamically paginated PDF file using mPDF.
     *
     * @param  array<string, mixed>  $payload
     */
    public function exportToFile(array $payload, string $outputPath): void
    {
        try {
            $options = $payload['options'];
            $isLandscape = ($options['orientation'] ?? 'portrait') === 'landscape';

            // Resolve all needed evidence images as JPEG, which mPDF embeds quickly and compactly
            $resolvedImages = [];
            if (! empty($options['include_evidence'])) {
                foreach ($payload['evidences'] as $ev) {
                    $resolved = $this->imageResolver->resolve($ev['file_path'] ?? null, forceCompatibleFormat: true, asJpeg: true);
                    if ($resolved !== null) {
                        $resolvedImages[$ev['id']] = $resolved;
                    }
                }
            }

            $tempDir = storage_path('app/private/temp/mpdf');
            if (! is_dir($tempDir)) {
                mkdir($tempDir, 0755, true);
            }

            $mpdf = new Mpdf([
                'mode' => 'utf-8',
                'format' => $isLandscape ? 'A4-L' : 'A4',
                'margin_left' => 14,
                'margin_right' => 14,
                'margin_top' => 18,
                'margin_bottom' => 18,
                'margin_header' => 8,
                'margin_footer' => 8,
                'tempDir' => $tempDir,
                'default_font' => 'dejavusans',
            ]);

            $mpdf->SetTitle((string) ($payload['meta']['report_title'] ?? 'QA Bug Report'));
            $mpdf->SetAuthor('QA Documentation & Bug Report Generator');
            $mpdf->showImageErrors = false;
            $mpdf->keep_table_proportions = true;

            $headerText = htmlspecialchars((string) ($options['header_text'] ?? ''), ENT_QUOTES, 'UTF-8');
            $footerText = htmlspecialchars((string) ($options['footer_text'] ?? ''), ENT_QUOTES, 'UTF-8');
            $pageNum = ! empty($options['show_page_number']) ? 'Halaman {PAGENO} / {nbpg}' : '';

            $mpdf->SetHTMLHeader(
                '<div style="font-size:7.5pt;color:#64748b;border-bottom:0.5pt solid #e2e8f0;padding-bottom:3pt;width:100%;">'.$headerText.'</div>'
            );
            $mpdf->SetHTMLFooter(
                '<table style="width:100%;font-size:7.5pt;color:#64748b;border-top:0.5pt solid #e2e8f0;padding-top:3pt;"><tr>'
                .'<td style="text-align:left;">'.$footerText.'</td>'
                .'<td style="text-align:right;">'.$pageNum.'</td>'
                .'</tr></table>'
            );

            $html = view('reports.pdf.report', [
                'payload' => $payload,
                'resolvedImages' => $resolvedImages,
            ])->render();

            $mpdf->WriteHTML($html);
            $mpdf->Output($outputPath, Destination::FILE);
        } finally {
            $this->imageResolver->cleanup();
        }
    }
}
