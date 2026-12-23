<?php

namespace App\Services\Exporters;

use App\Models\BugReport;
use App\Models\TestSession;
use Carbon\Carbon;
use PhpOffice\PhpSpreadsheet\Cell\StringValueBinder;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Worksheet\Drawing;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

class XlsxExporter
{
    /** @var array<int, string> */
    private array $usedSheetNames = [];

    public function __construct(
        private readonly EvidenceImageResolver $imageResolver,
    ) {}

    /**
     * Generate a multi-worksheet Excel (.xlsx) workbook containing:
     * 1. Summary
     * 2. Bug Reports
     * 3. Evidence (with real embedded images & proportional row heights)
     * 4. Testing Information
     * 5. Module - <Name> worksheet for each module included
     *
     * @param  array<string, mixed>  $payload
     */
    public function exportToFile(array $payload, string $outputPath): void
    {
        $this->usedSheetNames = [];

        try {
            $spreadsheet = new Spreadsheet;
            // User text starting with "=" must stay text and never become a formula
            $spreadsheet->setValueBinder((new StringValueBinder)->setNumericConversion(false));
            $spreadsheet->getProperties()
                ->setTitle((string) ($payload['meta']['report_title'] ?? 'QA Bug Report'))
                ->setCreator('QA Documentation & Bug Report Generator');

            $spreadsheet->getDefaultStyle()->getFont()->setName('Calibri')->setSize(10);

            // 1. Summary Sheet
            $summarySheet = $spreadsheet->getActiveSheet();
            $this->registerSheetName($summarySheet, 'Summary');
            $this->buildSummarySheet($summarySheet, $payload);

            // 2. Bug Reports Sheet
            $bugsSheet = $spreadsheet->createSheet();
            $this->registerSheetName($bugsSheet, 'Bug Reports');
            $this->buildBugReportsSheet($bugsSheet, $payload['bugs']);

            // 3. Evidence Sheet (with real embedded drawings)
            $evSheet = $spreadsheet->createSheet();
            $this->registerSheetName($evSheet, 'Evidence');
            $this->buildEvidenceSheet($evSheet, $payload['evidences']);

            // 4. Testing Information Sheet
            $sessionSheet = $spreadsheet->createSheet();
            $this->registerSheetName($sessionSheet, 'Testing Information');
            $this->buildTestingInfoSheet($sessionSheet, $payload['testing_sessions']);

            // 5. Dedicated worksheet per included module
            foreach ($payload['modules_grouped'] as $group) {
                $modSheet = $spreadsheet->createSheet();
                $this->registerSheetName($modSheet, 'Module - '.$group['module_name']);
                $this->buildBugReportsSheet($modSheet, $group['bugs']);
            }

            $spreadsheet->setActiveSheetIndex(0);

            $dir = dirname($outputPath);
            if (! is_dir($dir)) {
                mkdir($dir, 0755, true);
            }

            $writer = new Xlsx($spreadsheet);
            $writer->save($outputPath);
        } finally {
            $this->imageResolver->cleanup();
        }
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    private function buildSummarySheet(Worksheet $sheet, array $payload): void
    {
        $meta = $payload['meta'];
        $summary = $payload['summary'];

        $sheet->setCellValue('A1', $meta['report_title']);
        $sheet->mergeCells('A1:D1');
        $sheet->getStyle('A1')->getFont()->setBold(true)->setSize(15);

        $sheet->setCellValue('A2', $meta['report_description'] ?: 'Ringkasan Hasil Pengujian QA');
        $sheet->mergeCells('A2:D2');
        $sheet->getStyle('A2')->getFont()->setSize(10)->getColor()->setRGB('475569');

        $infoRows = [
            ['Aplikasi', implode(', ', $meta['applications']) ?: '-'],
            ['Periode Testing', ($meta['date_min'] ?: '-').' s/d '.($meta['date_max'] ?: '-')],
            ['Tipe Laporan', $meta['report_type'] === 'summary' ? 'Summary Report' : 'Individual Bug Report'],
            ['Tanggal Generate', Carbon::parse($meta['generated_at'])->format('d M Y H:i')],
            ['Total Bug', $summary['total_bugs']],
            ['Total Modul', $summary['total_modules']],
            ['Total Test Session', $summary['total_sessions']],
            ['Total Evidence', $summary['total_evidences']],
        ];

        $row = 4;
        $sheet->setCellValue("A{$row}", 'Informasi Laporan');
        $sheet->setCellValue("B{$row}", 'Nilai');
        $this->styleHeaderRow($sheet, "A{$row}:B{$row}");
        $row++;

        foreach ($infoRows as [$label, $value]) {
            $sheet->setCellValue("A{$row}", $label);
            $sheet->setCellValue("B{$row}", $value);
            $row++;
        }

        // Severity Breakdown
        $row++;
        $sevStart = $row;
        $sheet->setCellValue("A{$row}", 'Severity');
        $sheet->setCellValue("B{$row}", 'Total Bug');
        $this->styleHeaderRow($sheet, "A{$row}:B{$row}");
        $row++;
        foreach (['critical' => 'Critical', 'high' => 'High', 'medium' => 'Medium', 'low' => 'Low'] as $key => $label) {
            $sheet->setCellValue("A{$row}", $label);
            $sheet->setCellValue("B{$row}", $summary['by_severity'][$key] ?? 0);
            $row++;
        }
        $this->styleTableBorders($sheet, "A{$sevStart}:B".($row - 1));

        // Priority Breakdown
        $priRow = $sevStart;
        $sheet->setCellValue("D{$priRow}", 'Priority');
        $sheet->setCellValue("E{$priRow}", 'Total Bug');
        $this->styleHeaderRow($sheet, "D{$priRow}:E{$priRow}");
        $priRow++;
        foreach (['high' => 'High', 'medium' => 'Medium', 'low' => 'Low'] as $key => $label) {
            $sheet->setCellValue("D{$priRow}", $label);
            $sheet->setCellValue("E{$priRow}", $summary['by_priority'][$key] ?? 0);
            $priRow++;
        }
        $this->styleTableBorders($sheet, "D{$sevStart}:E".($priRow - 1));

        // Module Breakdown
        $row++;
        $modStart = $row;
        $sheet->setCellValue("A{$row}", 'Modul');
        $sheet->setCellValue("B{$row}", 'Aplikasi');
        $sheet->setCellValue("C{$row}", 'Total Bug');
        $this->styleHeaderRow($sheet, "A{$row}:C{$row}");
        $row++;
        foreach ($summary['by_module'] as $mod) {
            $sheet->setCellValue("A{$row}", $mod['module_name']);
            $sheet->setCellValue("B{$row}", $mod['application_name']);
            $sheet->setCellValue("C{$row}", $mod['bug_count']);
            $row++;
        }
        if ($row > $modStart + 1) {
            $this->styleTableBorders($sheet, "A{$modStart}:C".($row - 1));
        }

        $this->styleTableBorders($sheet, 'A4:B12');
        $sheet->getColumnDimension('A')->setWidth(24);
        $sheet->getColumnDimension('B')->setWidth(36);
        $sheet->getColumnDimension('C')->setWidth(14);
        $sheet->getColumnDimension('D')->setWidth(18);
        $sheet->getColumnDimension('E')->setWidth(14);
    }

    /**
     * @param  array<int, BugReport>  $bugs
     */
    private function buildBugReportsSheet(Worksheet $sheet, array $bugs): void
    {
        $headers = [
            'Bug ID',
            'Bug Title',
            'Application',
            'Module',
            'Test Session',
            'Platform',
            'Environment',
            'App Version',
            'Build Number',
            'Discovered Date',
            'Severity',
            'Priority',
            'Status',
            'Description',
            'Expected Result',
            'Actual Result',
            'Suspected Area',
            'Suspected Cause',
        ];

        $platformLabels = ['website' => 'Website', 'android' => 'Android', 'ios' => 'iOS'];
        $envLabels = ['production' => 'Production', 'pre_production' => 'Pre-production'];
        $areaLabels = [
            'frontend' => 'Frontend',
            'backend' => 'Backend',
            'database' => 'Database',
            'api_integration' => 'API / Integration',
            'infrastructure' => 'Infrastructure / Server',
            'unknown' => 'Unknown',
        ];

        $sheet->fromArray($headers, null, 'A1');
        $this->styleHeaderRow($sheet, 'A1:R1');
        $sheet->freezePane('A2');

        $row = 2;
        foreach ($bugs as $bug) {
            $sheet->fromArray([
                $bug->bug_code,
                $bug->title,
                $bug->application?->name ?? ($bug->platform === 'website' ? 'Website' : '-'),
                $bug->module?->name ?? '-',
                $bug->testSession?->session_code ?? '-',
                $platformLabels[$bug->platform] ?? $bug->platform,
                $envLabels[$bug->environment] ?? $bug->environment,
                $bug->app_version ?? '',
                $bug->build_number ?? '',
                $bug->discovered_date?->format('Y-m-d') ?? '',
                ucfirst($bug->severity),
                ucfirst($bug->priority),
                ucwords(str_replace('_', ' ', $bug->status)),
                $bug->description,
                $bug->expected_result,
                $bug->actual_result,
                $bug->suspected_area ? ($areaLabels[$bug->suspected_area] ?? $bug->suspected_area) : '',
                $bug->suspected_cause ?? '',
            ], null, "A{$row}");
            $row++;
        }

        if ($row > 2) {
            $lastRow = $row - 1;
            $this->styleTableBorders($sheet, "A1:R{$lastRow}");
            $sheet->getStyle("A2:R{$lastRow}")->getAlignment()->setWrapText(true)->setVertical(Alignment::VERTICAL_TOP);
            $sheet->setAutoFilter("A1:R{$lastRow}");
        }

        $widths = [
            'A' => 16, 'B' => 34, 'C' => 20, 'D' => 20, 'E' => 16, 'F' => 12,
            'G' => 16, 'H' => 13, 'I' => 13, 'J' => 15, 'K' => 11, 'L' => 10,
            'M' => 13, 'N' => 40, 'O' => 32, 'P' => 32, 'Q' => 18, 'R' => 30,
        ];
        foreach ($widths as $col => $width) {
            $sheet->getColumnDimension($col)->setWidth($width);
        }
    }

    /**
     * Embed real evidence images row-by-row with proportional dimensions and row heights.
     *
     * @param  array<int, array<string, mixed>>  $evidences
     */
    private function buildEvidenceSheet(Worksheet $sheet, array $evidences): void
    {
        $headers = ['Bug ID', 'Image Number', 'Image Title', 'Image Caption', 'Evidence Image'];
        $sheet->fromArray($headers, null, 'A1');
        $this->styleHeaderRow($sheet, 'A1:E1');
        $sheet->freezePane('A2');

        $sheet->getColumnDimension('A')->setWidth(16);
        $sheet->getColumnDimension('B')->setWidth(15);
        $sheet->getColumnDimension('C')->setWidth(28);
        $sheet->getColumnDimension('D')->setWidth(38);
        $sheet->getColumnDimension('E')->setWidth(46);

        $row = 2;
        foreach ($evidences as $ev) {
            $sheet->setCellValue("A{$row}", $ev['bug_code']);
            $sheet->setCellValue("B{$row}", $ev['image_number']);
            $sheet->setCellValue("C{$row}", $ev['title']);
            $sheet->setCellValue("D{$row}", $ev['caption'] ?? '');

            $resolved = $this->imageResolver->resolve($ev['file_path'] ?? null, forceCompatibleFormat: true);
            if ($resolved !== null) {
                $dims = EvidenceImageResolver::fitDimensions(
                    $resolved['width'],
                    $resolved['height'],
                    300,
                    180,
                );

                $drawing = new Drawing;
                $drawing->setName($ev['image_number'].' - '.$ev['title']);
                $drawing->setDescription((string) ($ev['caption'] ?? $ev['title']));
                $drawing->setPath($resolved['path']);
                $drawing->setHeight((int) max(40, round($dims['height'])));
                $drawing->setCoordinates("E{$row}");
                $drawing->setOffsetX(8);
                $drawing->setOffsetY(6);
                $drawing->setWorksheet($sheet);

                // Convert px height to Excel row points (~0.75 pt/px) + padding
                $sheet->getRowDimension($row)->setRowHeight(max(60, round($dims['height'] * 0.78 + 14)));
            } else {
                $sheet->setCellValue("E{$row}", '(File gambar tidak ditemukan)');
                $sheet->getRowDimension($row)->setRowHeight(24);
            }

            $row++;
        }

        if ($row > 2) {
            $lastRow = $row - 1;
            $this->styleTableBorders($sheet, "A1:E{$lastRow}");
            $sheet->getStyle("A2:D{$lastRow}")->getAlignment()->setWrapText(true)->setVertical(Alignment::VERTICAL_TOP);
        }
    }

    /**
     * @param  array<int, TestSession>  $sessions
     */
    private function buildTestingInfoSheet(Worksheet $sheet, array $sessions): void
    {
        $headers = [
            'Test Session',
            'Application',
            'Platform',
            'Environment',
            'App Version',
            'Build Number',
            'Testing Date',
            'Start Time',
            'End Time',
            'Notes',
        ];
        $sheet->fromArray($headers, null, 'A1');
        $this->styleHeaderRow($sheet, 'A1:J1');
        $sheet->freezePane('A2');

        $platformLabels = ['website' => 'Website', 'android' => 'Android', 'ios' => 'iOS'];
        $envLabels = ['production' => 'Production', 'pre_production' => 'Pre-production'];

        $row = 2;
        foreach ($sessions as $s) {
            $sheet->fromArray([
                "{$s->session_code} — {$s->name}",
                $s->application?->name ?? ($s->platform === 'website' ? 'Website' : '-'),
                $platformLabels[$s->platform] ?? $s->platform,
                $envLabels[$s->environment] ?? $s->environment,
                $s->app_version ?? '',
                $s->build_number ?? '',
                $s->testing_date?->format('Y-m-d') ?? '',
                $s->start_time ? substr((string) $s->start_time, 0, 5) : '',
                $s->end_time ? substr((string) $s->end_time, 0, 5) : '',
                $s->notes ?? '',
            ], null, "A{$row}");
            $row++;
        }

        if ($row > 2) {
            $lastRow = $row - 1;
            $this->styleTableBorders($sheet, "A1:J{$lastRow}");
            $sheet->getStyle("A2:J{$lastRow}")->getAlignment()->setWrapText(true)->setVertical(Alignment::VERTICAL_TOP);
        }

        $widths = [
            'A' => 30, 'B' => 22, 'C' => 12, 'D' => 16, 'E' => 14,
            'F' => 14, 'G' => 15, 'H' => 12, 'I' => 12, 'J' => 40,
        ];
        foreach ($widths as $col => $width) {
            $sheet->getColumnDimension($col)->setWidth($width);
        }
    }

    /**
     * Sanitize worksheet title to satisfy Excel's 31-char limit & forbidden characters,
     * ensuring uniqueness with numeric suffixes if two module names collide after truncation.
     */
    private function registerSheetName(Worksheet $sheet, string $desired): void
    {
        $sanitized = preg_replace('/[\\\\\/\?\*\[\]\:]/', ' ', $desired) ?? 'Sheet';
        $sanitized = trim(preg_replace('/\s+/', ' ', $sanitized) ?? 'Sheet');
        if ($sanitized === '') {
            $sanitized = 'Sheet';
        }

        $base = mb_substr($sanitized, 0, 31);
        $candidate = $base;
        $counter = 2;

        while (in_array(strtolower($candidate), $this->usedSheetNames, true)) {
            $suffix = "_{$counter}";
            $candidate = mb_substr($base, 0, 31 - strlen($suffix)).$suffix;
            $counter++;
        }

        $this->usedSheetNames[] = strtolower($candidate);
        $sheet->setTitle($candidate);
    }

    private function styleHeaderRow(Worksheet $sheet, string $range): void
    {
        $sheet->getStyle($range)->applyFromArray([
            'font' => ['bold' => true, 'color' => ['rgb' => '0F172A']],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'E2E8F0']],
            'borders' => ['allBorders' => ['borderStyle' => Border::BORDER_THIN, 'color' => ['rgb' => '94A3B8']]],
            'alignment' => ['vertical' => Alignment::VERTICAL_CENTER],
        ]);
        $firstRow = (int) preg_replace('/\D/', '', explode(':', $range)[0]);
        $sheet->getRowDimension($firstRow)->setRowHeight(22);
    }

    private function styleTableBorders(Worksheet $sheet, string $range): void
    {
        $sheet->getStyle($range)->getBorders()->getAllBorders()
            ->setBorderStyle(Border::BORDER_THIN)
            ->getColor()->setRGB('CBD5E1');
    }
}
