<?php

namespace App\Services\Exporters;

use App\Models\BugEvidence;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use PhpOffice\PhpWord\IOFactory;
use PhpOffice\PhpWord\PhpWord;
use PhpOffice\PhpWord\Settings;
use PhpOffice\PhpWord\SimpleType\Jc;
use PhpOffice\PhpWord\SimpleType\TblWidth;

class DocxExporter
{
    public function __construct(
        private readonly EvidenceImageResolver $imageResolver,
    ) {}

    /**
     * Generate a true editable Microsoft Word (.docx) document with headings,
     * clean tables, embedded evidence images, captions, and page breaks.
     *
     * @param  array<string, mixed>  $payload
     */
    public function exportToFile(array $payload, string $outputPath): void
    {
        try {
            $payload = $this->withoutControlCharacters($payload);
            $meta = $payload['meta'];
            $options = $payload['options'];
            $summary = $payload['summary'];
            $sessions = $payload['testing_sessions'];
            $modulesGrouped = $payload['modules_grouped'];

            $isLandscape = ($options['orientation'] ?? 'portrait') === 'landscape';
            $twoPerRow = ($options['evidence_layout'] ?? 'two_per_row') === 'two_per_row';

            // Usable content width in points (A4 width minus margins)
            $contentWidthPt = $isLandscape ? 730 : 485;
            $maxImgWidthPt = $twoPerRow ? ($isLandscape ? 330 : 215) : ($isLandscape ? 660 : 450);
            $maxImgHeightPt = $twoPerRow ? 220 : 340;

            // PHPWord writes raw text into the XML by default, so "&" or "<" would corrupt the file
            Settings::setOutputEscapingEnabled(true);

            $phpWord = new PhpWord;
            $phpWord->getSettings()->setUpdateFields(true);
            $phpWord->setDefaultFontName('Calibri');
            $phpWord->setDefaultFontSize(10);

            $phpWord->addTitleStyle(1, ['size' => 18, 'bold' => true, 'color' => '0F172A'], ['spaceAfter' => 80]);
            $phpWord->addTitleStyle(2, ['size' => 13, 'bold' => true, 'color' => '0F172A'], ['spaceBefore' => 200, 'spaceAfter' => 100]);
            $phpWord->addTitleStyle(3, ['size' => 11, 'bold' => true, 'color' => '1E293B'], ['spaceBefore' => 140, 'spaceAfter' => 60]);

            $tableStyle = [
                'borderSize' => 4,
                'borderColor' => 'CBD5E1',
                'cellMargin' => 80,
                'unit' => TblWidth::PERCENT,
                'width' => 100 * 50,
            ];
            $headerBg = ['bgColor' => 'F1F5F9'];
            $headerFont = ['bold' => true, 'size' => 9, 'color' => '334155'];
            $cellFont = ['size' => 9, 'color' => '0F172A'];
            $mutedFont = ['size' => 8.5, 'color' => '64748B'];

            $severityLabels = ['critical' => 'Critical', 'high' => 'High', 'medium' => 'Medium', 'low' => 'Low'];
            $priorityLabels = ['high' => 'High', 'medium' => 'Medium', 'low' => 'Low'];
            $statusLabels = [
                'open' => 'Open',
                'in_progress' => 'In Progress',
                'fixed' => 'Fixed',
                'retest' => 'Retest',
                'closed' => 'Closed',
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

            $section = $phpWord->addSection([
                'orientation' => $isLandscape ? 'landscape' : 'portrait',
                'marginTop' => 900,
                'marginBottom' => 900,
                'marginLeft' => 900,
                'marginRight' => 900,
            ]);

            // Header & Footer
            $header = $section->addHeader();
            $header->addText(
                (string) ($options['header_text'] ?? 'QA Bug Report'),
                ['size' => 8, 'color' => '64748B'],
                ['alignment' => Jc::LEFT, 'borderBottomSize' => 4, 'borderBottomColor' => 'E2E8F0']
            );

            $footer = $section->addFooter();
            $footerTable = $footer->addTable(['width' => 100 * 50, 'unit' => TblWidth::PERCENT]);
            $footerTable->addRow();
            $footerTable->addCell(7000)->addText(
                (string) ($options['footer_text'] ?? ''),
                ['size' => 8, 'color' => '64748B']
            );
            $pageCell = $footerTable->addCell(3000);
            if (! empty($options['show_page_number'])) {
                $pageCell->addPreserveText(
                    'Halaman {PAGE} / {NUMPAGES}',
                    ['size' => 8, 'color' => '64748B'],
                    ['alignment' => Jc::RIGHT]
                );
            }

            // Document Title
            $section->addTitle((string) $meta['report_title'], 1);
            if (! empty($meta['report_description'])) {
                $section->addText((string) $meta['report_description'], ['size' => 10, 'color' => '475569'], ['spaceAfter' => 60]);
            }
            $section->addText(
                sprintf(
                    'Aplikasi: %s | Tipe: %s | Periode: %s s/d %s | Dibuat: %s',
                    implode(', ', $meta['applications']) ?: '-',
                    $meta['report_type'] === 'summary' ? 'Summary Report' : 'Individual Bug Report',
                    $meta['date_min'] ?: '-',
                    $meta['date_max'] ?: '-',
                    Carbon::parse($meta['generated_at'])->format('d M Y H:i')
                ),
                $mutedFont,
                ['spaceAfter' => 160, 'borderBottomSize' => 12, 'borderBottomColor' => '0F172A']
            );

            // Summary
            if (! empty($options['include_summary'])) {
                $section->addTitle('Ringkasan Hasil Pengujian', 2);

                $kpiTbl = $section->addTable($tableStyle);
                $kpiTbl->addRow(null, ['cantSplit' => true]);
                foreach ([
                    ['Total Bug', (string) $summary['total_bugs']],
                    ['Total Modul', (string) $summary['total_modules']],
                    ['Test Sessions', (string) $summary['total_sessions']],
                    ['Total Evidence', (string) $summary['total_evidences']],
                ] as [$lbl, $val]) {
                    $cell = $kpiTbl->addCell(25 * 50, ['bgColor' => 'F8FAFC']);
                    $cell->addText($lbl, ['size' => 8, 'color' => '64748B']);
                    $cell->addText($val, ['size' => 16, 'bold' => true, 'color' => '0F172A']);
                }

                $section->addTextBreak(1);

                $sevTbl = $section->addTable($tableStyle);
                $sevTbl->addRow(null, ['tblHeader' => true, 'cantSplit' => true]);
                $sevTbl->addCell(35 * 50, $headerBg)->addText('Severity', $headerFont);
                $sevTbl->addCell(15 * 50, $headerBg)->addText('Jumlah', $headerFont);
                $sevTbl->addCell(35 * 50, $headerBg)->addText('Priority', $headerFont);
                $sevTbl->addCell(15 * 50, $headerBg)->addText('Jumlah', $headerFont);

                $sevRows = ['critical', 'high', 'medium', 'low'];
                $priRows = ['high', 'medium', 'low', null];
                foreach ($sevRows as $idx => $sev) {
                    $pri = $priRows[$idx];
                    $sevTbl->addRow(null, ['cantSplit' => true]);
                    $sevTbl->addCell()->addText($severityLabels[$sev], $cellFont);
                    $sevTbl->addCell()->addText((string) ($summary['by_severity'][$sev] ?? 0), $cellFont);
                    $sevTbl->addCell()->addText($pri ? $priorityLabels[$pri] : '', $cellFont);
                    $sevTbl->addCell()->addText($pri ? (string) ($summary['by_priority'][$pri] ?? 0) : '', $cellFont);
                }
            }

            // Testing Information
            if (! empty($options['include_testing_info']) && count($sessions) > 0) {
                $section->addTitle('Informasi Testing', 2);
                $sessTbl = $section->addTable($tableStyle);
                $sessTbl->addRow(null, ['tblHeader' => true, 'cantSplit' => true]);
                foreach (['Session', 'Aplikasi', 'Platform', 'Environment', 'Versi / Build', 'Tanggal'] as $col) {
                    $sessTbl->addCell(null, $headerBg)->addText($col, $headerFont);
                }
                foreach ($sessions as $s) {
                    $sessTbl->addRow(null, ['cantSplit' => true]);
                    $sessTbl->addCell()->addText("{$s->session_code} — {$s->name}", $cellFont);
                    $appLabel = $s->application?->name ?? ($s->platform === 'website' ? 'Website' : '-');
                    if ($s->module) {
                        $appLabel .= " ({$s->module->name})";
                    }
                    $sessTbl->addCell()->addText($appLabel, $cellFont);
                    $sessTbl->addCell()->addText($platformLabels[$s->platform] ?? $s->platform, $cellFont);
                    $sessTbl->addCell()->addText($envLabels[$s->environment] ?? $s->environment, $cellFont);
                    $sessTbl->addCell()->addText(
                        implode(' · ', array_filter([$s->app_version, $s->build_number, $s->release_version, $s->build_version])) ?: '-',
                        $cellFont
                    );
                    $sessTbl->addCell()->addText($s->testing_date?->format('d M Y') ?? '-', $cellFont);
                }
            }

            // Modules & Bugs
            foreach ($modulesGrouped as $groupIdx => $group) {
                if ($groupIdx > 0 && ! empty($options['page_break_per_module'])) {
                    $section->addPageBreak();
                }

                $section->addTitle("Modul: {$group['module_name']} ({$group['bug_count']} bug)", 2);

                if ($meta['report_type'] === 'summary') {
                    $sumTbl = $section->addTable($tableStyle);
                    $sumTbl->addRow(null, ['tblHeader' => true, 'cantSplit' => true]);
                    foreach (['Bug ID', 'Judul Bug', 'Platform', 'Severity', 'Priority', 'Status'] as $col) {
                        $sumTbl->addCell(null, $headerBg)->addText($col, $headerFont);
                    }
                    foreach ($group['bugs'] as $bug) {
                        $sumTbl->addRow(null, ['cantSplit' => true]);
                        $sumTbl->addCell()->addText($bug->bug_code, ['size' => 8.5, 'bold' => true]);
                        $sumTbl->addCell()->addText($bug->title, $cellFont);
                        $sumTbl->addCell()->addText($platformLabels[$bug->platform] ?? $bug->platform, $cellFont);
                        $sumTbl->addCell()->addText($severityLabels[$bug->severity] ?? $bug->severity, $cellFont);
                        $sumTbl->addCell()->addText($priorityLabels[$bug->priority] ?? $bug->priority, $cellFont);
                        $sumTbl->addCell()->addText($statusLabels[$bug->status] ?? $bug->status, $cellFont);
                    }
                }

                if ($meta['report_type'] === 'individual' || ! empty($options['include_evidence'])) {
                    foreach ($group['bugs'] as $bugIdx => $bug) {
                        if ($bugIdx > 0 && ! empty($options['page_break_per_bug'])) {
                            $section->addPageBreak();
                        }

                        $section->addTitle("[{$bug->bug_code}] {$bug->title}", 3);

                        // Structured metadata table
                        $metaTbl = $section->addTable($tableStyle);
                        $metaTbl->addRow(null, ['cantSplit' => true]);
                        $metaTbl->addCell(25 * 50, $headerBg)->addText('Aplikasi', $headerFont);
                        $metaTbl->addCell(25 * 50)->addText(
                            $bug->application?->name ?? ($bug->platform === 'website' ? 'Website' : '-'),
                            $cellFont
                        );
                        $metaTbl->addCell(25 * 50, $headerBg)->addText('Modul', $headerFont);
                        $metaTbl->addCell(25 * 50)->addText($bug->module?->name ?? '-', $cellFont);

                        $metaTbl->addRow(null, ['cantSplit' => true]);
                        $metaTbl->addCell(null, $headerBg)->addText('Test Session', $headerFont);
                        $metaTbl->addCell()->addText($bug->testSession?->session_code ?? '-', $cellFont);
                        $metaTbl->addCell(null, $headerBg)->addText('Tanggal', $headerFont);
                        $metaTbl->addCell()->addText($bug->discovered_date?->format('d M Y') ?? '-', $cellFont);

                        $metaTbl->addRow(null, ['cantSplit' => true]);
                        $metaTbl->addCell(null, $headerBg)->addText('Platform / Env', $headerFont);
                        $metaTbl->addCell()->addText(
                            ($platformLabels[$bug->platform] ?? $bug->platform).' / '.($envLabels[$bug->environment] ?? $bug->environment),
                            $cellFont
                        );
                        $metaTbl->addCell(null, $headerBg)->addText('Versi / Build', $headerFont);
                        $metaTbl->addCell()->addText(
                            implode(' · ', array_filter([$bug->app_version, $bug->build_number, $bug->release_version, $bug->build_version])) ?: '-',
                            $cellFont
                        );

                        $metaTbl->addRow(null, ['cantSplit' => true]);
                        $metaTbl->addCell(null, $headerBg)->addText('Severity / Priority', $headerFont);
                        $metaTbl->addCell()->addText(
                            ($severityLabels[$bug->severity] ?? $bug->severity).' / '.($priorityLabels[$bug->priority] ?? $bug->priority),
                            ['size' => 9, 'bold' => true]
                        );
                        $metaTbl->addCell(null, $headerBg)->addText('Status', $headerFont);
                        $metaTbl->addCell()->addText($statusLabels[$bug->status] ?? $bug->status, $cellFont);

                        if (! empty($options['include_bug_details'])) {
                            $section->addText('Deskripsi', ['bold' => true, 'size' => 9], ['spaceBefore' => 100, 'spaceAfter' => 20]);
                            $this->addMultilineText($section, $bug->description, $cellFont);

                            if (! empty($bug->preconditions)) {
                                $section->addText('Preconditions', ['bold' => true, 'size' => 9], ['spaceBefore' => 80, 'spaceAfter' => 20]);
                                $this->addMultilineText($section, $bug->preconditions, $cellFont);
                            }

                            $resTbl = $section->addTable($tableStyle);
                            $resTbl->addRow(null, ['cantSplit' => true]);
                            $expCell = $resTbl->addCell(50 * 50, ['bgColor' => 'ECFDF5']);
                            $expCell->addText('Expected Result', ['bold' => true, 'size' => 8.5, 'color' => '065F46']);
                            $this->addMultilineText($expCell, $bug->expected_result, $cellFont);

                            $actCell = $resTbl->addCell(50 * 50, ['bgColor' => 'FEF2F2']);
                            $actCell->addText('Actual Result', ['bold' => true, 'size' => 8.5, 'color' => '991B1B']);
                            $this->addMultilineText($actCell, $bug->actual_result, $cellFont);
                        }

                        if (! empty($options['include_reproduction_steps']) && $bug->steps->isNotEmpty()) {
                            $section->addText('Langkah Reproduksi', ['bold' => true, 'size' => 9], ['spaceBefore' => 100, 'spaceAfter' => 20]);
                            foreach ($bug->steps as $step) {
                                $section->addText(
                                    "{$step->step_number}. {$step->instruction}",
                                    $cellFont,
                                    ['indentation' => ['left' => 240], 'spaceAfter' => 30]
                                );
                            }
                        }

                        if (! empty($options['include_initial_analysis']) && ($bug->suspected_area || $bug->suspected_cause)) {
                            $section->addText(
                                'Analisis Awal QA (Dugaan, bukan root cause terkonfirmasi)',
                                ['bold' => true, 'size' => 9],
                                ['spaceBefore' => 80, 'spaceAfter' => 20]
                            );
                            $areaLabel = $bug->suspected_area ? ($areaLabels[$bug->suspected_area] ?? $bug->suspected_area) : '-';
                            $section->addText("Area: {$areaLabel}", $cellFont, ['spaceAfter' => 20]);
                            if ($bug->suspected_cause) {
                                $this->addMultilineText($section, 'Dugaan Penyebab: '.$bug->suspected_cause, $cellFont);
                            }
                        }

                        if (! empty($options['include_device_info']) && ($bug->device_name || $bug->os_name || $bug->browser_name)) {
                            $deviceSummary = implode(' · ', array_filter([
                                $bug->device_name,
                                trim(implode(' ', array_filter([$bug->os_name, $bug->os_version]))),
                                trim(implode(' ', array_filter([$bug->browser_name, $bug->browser_version]))),
                            ]));
                            $section->addText("Perangkat & Browser: {$deviceSummary}", $mutedFont, ['spaceBefore' => 60, 'spaceAfter' => 60]);
                        }

                        if (! empty($options['include_evidence']) && $bug->evidences->isNotEmpty()) {
                            $section->addText(
                                "Evidence / Screenshots ({$bug->evidences->count()})",
                                ['bold' => true, 'size' => 9],
                                ['spaceBefore' => 100, 'spaceAfter' => 40, 'keepNext' => true]
                            );

                            if ($twoPerRow) {
                                $evTbl = $section->addTable([
                                    'borderSize' => 4,
                                    'borderColor' => 'E2E8F0',
                                    'cellMargin' => 80,
                                    'unit' => TblWidth::PERCENT,
                                    'width' => 100 * 50,
                                ]);
                                foreach ($bug->evidences->chunk(2) as $pair) {
                                    $evTbl->addRow(null, ['cantSplit' => true]);
                                    foreach ($pair as $ev) {
                                        $cell = $evTbl->addCell(50 * 50);
                                        $this->embedEvidenceIntoContainer($cell, $ev, $maxImgWidthPt, $maxImgHeightPt);
                                    }
                                    if ($pair->count() === 1) {
                                        $evTbl->addCell(50 * 50);
                                    }
                                }
                            } else {
                                foreach ($bug->evidences as $ev) {
                                    $evTbl = $section->addTable([
                                        'borderSize' => 4,
                                        'borderColor' => 'E2E8F0',
                                        'cellMargin' => 90,
                                        'unit' => TblWidth::PERCENT,
                                        'width' => 100 * 50,
                                    ]);
                                    $evTbl->addRow(null, ['cantSplit' => true]);
                                    $cell = $evTbl->addCell(100 * 50);
                                    $this->embedEvidenceIntoContainer($cell, $ev, min($maxImgWidthPt, $contentWidthPt - 30), $maxImgHeightPt);
                                    $section->addTextBreak(1);
                                }
                            }
                        }

                        $section->addTextBreak(1);
                    }
                }
            }

            $dir = dirname($outputPath);
            if (! is_dir($dir)) {
                mkdir($dir, 0755, true);
            }

            $writer = IOFactory::createWriter($phpWord, 'Word2007');
            $writer->save($outputPath);
        } finally {
            $this->imageResolver->cleanup();
        }
    }

    /**
     * Drop control characters that XML 1.0 forbids (e.g. ANSI colors in pasted terminal logs),
     * working on model copies so the caller's payload stays unchanged.
     */
    private function withoutControlCharacters(mixed $value): mixed
    {
        if (is_string($value)) {
            return preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', '', $value);
        }

        if (is_array($value)) {
            return array_map($this->withoutControlCharacters(...), $value);
        }

        if ($value instanceof Collection) {
            return $value->map($this->withoutControlCharacters(...));
        }

        if ($value instanceof Model) {
            $copy = clone $value;
            $copy->setRawAttributes($this->withoutControlCharacters($value->getAttributes()));
            $copy->setRelations($this->withoutControlCharacters($value->getRelations()));

            return $copy;
        }

        return $value;
    }

    /**
     * @param  mixed  $container
     * @param  BugEvidence  $ev
     */
    private function embedEvidenceIntoContainer($container, $ev, float $maxWidthPt, float $maxHeightPt): void
    {
        $resolved = $this->imageResolver->resolve($ev->file_path, forceCompatibleFormat: true);
        if ($resolved !== null) {
            $dims = EvidenceImageResolver::fitDimensions(
                $resolved['width'],
                $resolved['height'],
                $maxWidthPt,
                $maxHeightPt,
            );

            $container->addImage($resolved['path'], [
                'width' => $dims['width'],
                'height' => $dims['height'],
                'alignment' => Jc::CENTER,
            ]);
        }

        $container->addText(
            "{$ev->image_number} — {$ev->title}",
            ['bold' => true, 'size' => 8.5, 'color' => '0F172A'],
            ['spaceBefore' => 40, 'spaceAfter' => 20]
        );
        if (! empty($ev->caption)) {
            $container->addText(
                (string) $ev->caption,
                ['size' => 8, 'color' => '475569'],
                ['spaceAfter' => 0]
            );
        }
    }

    /**
     * @param  mixed  $container
     * @param  array<string, mixed>  $fontStyle
     */
    private function addMultilineText($container, ?string $text, array $fontStyle): void
    {
        if ($text === null || $text === '') {
            $container->addText('-', $fontStyle);

            return;
        }
        $lines = preg_split("/\r\n|\n|\r/", $text) ?: [$text];
        foreach ($lines as $line) {
            $container->addText($line, $fontStyle, ['spaceAfter' => 30]);
        }
    }
}
