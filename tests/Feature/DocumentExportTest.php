<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\BugEvidence;
use App\Models\BugReport;
use App\Models\Module;
use App\Models\TestSession;
use App\Models\User;
use App\Services\Exporters\ReportExportManager;
use App\Services\ReportDataService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\IOFactory;
use Tests\TestCase;
use ZipArchive;

class DocumentExportTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    private string $tempOutDir;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');

        $this->tempOutDir = sys_get_temp_dir().DIRECTORY_SEPARATOR.'qa_export_test_'.Str::random(6);
        mkdir($this->tempOutDir, 0755, true);

        $this->user = User::factory()->create(['preferences' => config('qa.defaults')]);
        $this->seedHeavyDataset();
    }

    protected function tearDown(): void
    {
        foreach (glob($this->tempOutDir.DIRECTORY_SEPARATOR.'*') ?: [] as $file) {
            @unlink($file);
        }
        @rmdir($this->tempOutDir);
        parent::tearDown();
    }

    private function createStoredImage(int $w, int $h, string $ext, string $label): array
    {
        $im = imagecreatetruecolor($w, $h);
        $bg = imagecolorallocate($im, 240, 244, 248);
        imagefill($im, 0, 0, $bg);
        $accent = imagecolorallocate($im, 30, 64, 175);
        imagefilledrectangle($im, 15, 15, max(20, $w - 15), min($h - 15, 80), $accent);
        $white = imagecolorallocate($im, 255, 255, 255);
        imagestring($im, 4, 25, 35, $label, $white);

        ob_start();
        if ($ext === 'webp') {
            imagewebp($im, null, 88);
        } else {
            imagejpeg($im, null, 90);
        }
        $bytes = (string) ob_get_clean();
        unset($im);

        $uuid = Str::uuid()->toString().".{$ext}";
        $rel = "evidences/1/1/{$uuid}";
        Storage::disk('local')->put($rel, $bytes);

        return [$uuid, $rel, strlen($bytes)];
    }

    private function seedHeavyDataset(): void
    {
        // Modules first (with long module name containing forbidden Excel characters!)
        $modInv = Module::create([
            'name' => 'Inventory / Warehouse & Stock: Adjustment Management [V2]',
        ]);
        $modSales = Module::create([
            'name' => 'Sales & Invoicing',
        ]);
        $modFinance = Module::create([
            'name' => 'Finance / Accounting',
        ]);

        $app = Application::create(['module_id' => $modInv->id, 'code' => 'ERP-01', 'name' => 'ERP Enterprise']);

        $session = TestSession::create([
            'module_id' => $modInv->id,
            'application_id' => $app->id,
            'session_code' => 'SES-2026-0001',
            'name' => 'Full Regression Q4',
            'testing_date' => '2026-12-20',
            'platform' => 'website',
            'environment' => 'pre_production',
            'release_version' => 'v3.1.0',
            'build_version' => '20261220.4',
            'start_time' => '09:00',
            'end_time' => '15:30',
            'notes' => 'Testing lintas modul ERP.',
        ]);

        $longCaption = str_repeat('Ini adalah caption panjang untuk menguji pembungkusan teks dan pagination gambar agar tetap menyatu. ', 4);

        // Bug 1: Many steps + 3 different-sized WebP/JPG images + long caption
        $bug1 = BugReport::create([
            'bug_code' => 'BUG-2026-0001',
            'application_id' => $app->id,
            'test_session_id' => $session->id,
            'module_id' => $modInv->id,
            'discovered_date' => '2026-12-19',
            'platform' => 'website',
            'environment' => 'pre_production',
            'release_version' => 'v3.1.0',
            'title' => 'Stock Adjustment Error 500 saat qty negatif',
            'description' => "Terjadi error HTTP 500 ketika user menyimpan penyesuaian stok.\nBaris kedua deskripsi.",
            'preconditions' => 'User login sebagai Admin Gudang.',
            'expected_result' => 'Validasi menampilkan pesan error yang ramah.',
            'actual_result' => 'Muncul halaman 500 Internal Server Error.',
            'suspected_area' => 'backend',
            'suspected_cause' => 'Belum ada guard untuk nilai qty negatif.',
            'severity' => 'critical',
            'priority' => 'high',
            'status' => 'open',
            'device_name' => 'ASUS Laptop',
            'os_name' => 'Windows',
            'os_version' => '11',
            'browser_name' => 'Google Chrome',
            'browser_version' => '140.x',
        ]);

        for ($i = 1; $i <= 8; $i++) {
            $bug1->steps()->create([
                'step_number' => $i,
                'instruction' => "Langkah reproduksi ke-{$i}: lakukan tindakan pengujian pada modul Inventory.",
            ]);
        }

        foreach ([
            [1, 1600, 600, 'webp', 'Wide Banner Screenshot'],
            [2, 500, 1100, 'webp', 'Tall Mobile Screenshot'],
            [3, 800, 800, 'jpg', 'Square Dialog Screenshot'],
        ] as [$order, $w, $h, $ext, $title]) {
            [$uuid, $rel, $size] = $this->createStoredImage($w, $h, $ext, $title);
            BugEvidence::create([
                'bug_report_id' => $bug1->id,
                'title' => $title,
                'caption' => $longCaption,
                'original_file_name' => "shot_{$order}.{$ext}",
                'stored_file_name' => $uuid,
                'file_path' => $rel,
                'original_format' => $ext,
                'stored_format' => $ext,
                'mime_type' => $ext === 'webp' ? 'image/webp' : 'image/jpeg',
                'original_size' => $size,
                'compressed_size' => $size,
                'width' => $w,
                'height' => $h,
                'sort_order' => $order,
                'optimization_status' => 'completed',
            ]);
        }

        // Bug 2: In Sales, with 1 evidence
        $bug2 = BugReport::create([
            'bug_code' => 'BUG-2026-0002',
            'application_id' => $app->id,
            'test_session_id' => $session->id,
            'module_id' => $modSales->id,
            'discovered_date' => '2026-12-20',
            'platform' => 'website',
            'environment' => 'pre_production',
            'title' => 'Total Invoice tidak termasuk PPN 11%',
            'description' => 'Perhitungan total kurang akurat.',
            'expected_result' => 'Total termasuk PPN.',
            'actual_result' => 'PPN bernilai 0.',
            'severity' => 'high',
            'priority' => 'high',
            'status' => 'in_progress',
        ]);
        [$uuid2, $rel2, $size2] = $this->createStoredImage(1024, 640, 'webp', 'Invoice Total Bug');
        BugEvidence::create([
            'bug_report_id' => $bug2->id,
            'title' => 'Tampilan Total Invoice',
            'caption' => 'Kolom PPN menampilkan 0.',
            'original_file_name' => 'invoice.webp',
            'stored_file_name' => $uuid2,
            'file_path' => $rel2,
            'original_format' => 'webp',
            'stored_format' => 'webp',
            'mime_type' => 'image/webp',
            'original_size' => $size2,
            'compressed_size' => $size2,
            'width' => 1024,
            'height' => 640,
            'sort_order' => 1,
            'optimization_status' => 'skipped',
        ]);

        // Bug 3: In Finance, NO evidence (must render cleanly!)
        BugReport::create([
            'bug_code' => 'BUG-2026-0003',
            'application_id' => $app->id,
            'test_session_id' => $session->id,
            'module_id' => $modFinance->id,
            'discovered_date' => '2026-12-20',
            'platform' => 'website',
            'environment' => 'pre_production',
            'title' => 'Export jurnal bulanan lambat > 30 detik',
            'description' => 'Waktu proses melebihi ekspektasi.',
            'expected_result' => 'Selesai < 5 detik.',
            'actual_result' => 'Selesai dalam 38 detik.',
            'severity' => 'medium',
            'priority' => 'low',
            'status' => 'open',
        ]);
    }

    private function buildConfig(string $format, string $orientation = 'portrait', string $evLayout = 'two_per_row'): array
    {
        return [
            'filters' => [],
            'selection_mode' => 'all',
            'report_title' => 'Laporan Regression ERP Q4',
            'report_description' => 'Dokumentasi lengkap pengujian lintas modul.',
            'report_type' => 'individual',
            'export_format' => $format,
            'include_summary' => true,
            'include_testing_info' => true,
            'include_bug_details' => true,
            'include_reproduction_steps' => true,
            'include_initial_analysis' => true,
            'include_device_info' => true,
            'include_evidence' => true,
            'orientation' => $orientation,
            'page_break_per_module' => true,
            'page_break_per_bug' => false,
            'evidence_layout' => $evLayout,
            'header_text' => 'QA Bug Report — ERP Enterprise',
            'footer_text' => 'Confidential — Internal QA',
            'show_page_number' => true,
        ];
    }

    public function test_exports_valid_pdf_with_dynamic_pagination_and_images(): void
    {
        $dataService = app(ReportDataService::class);
        $manager = app(ReportExportManager::class);

        $outPath = $this->tempOutDir.DIRECTORY_SEPARATOR.'test_report.pdf';
        $payload = $dataService->buildPayload($this->buildConfig('pdf', 'portrait', 'two_per_row'));
        $manager->exportToFile($payload, $outPath);

        $this->assertFileExists($outPath);
        $content = (string) file_get_contents($outPath);
        $this->assertStringStartsWith('%PDF-', $content);
        $this->assertGreaterThan(20000, strlen($content));

        // Ensure temp converted images were cleaned up
        $leftovers = glob(storage_path('app/private/temp/exports/img_*.png')) ?: [];
        $this->assertCount(0, $leftovers);

        // Also test HTTP download endpoint
        $response = $this->actingAs($this->user)
            ->post('/report-builder/export', $this->buildConfig('pdf', 'landscape', 'one_per_row'));
        $response->assertOk()
            ->assertHeader('Content-Type', 'application/pdf')
            ->assertHeader('X-Content-Type-Options', 'nosniff');
    }

    public function test_exports_valid_editable_docx_with_embedded_images(): void
    {
        $dataService = app(ReportDataService::class);
        $manager = app(ReportExportManager::class);

        $outPath = $this->tempOutDir.DIRECTORY_SEPARATOR.'test_report.docx';
        $payload = $dataService->buildPayload($this->buildConfig('docx', 'portrait', 'two_per_row'));
        $manager->exportToFile($payload, $outPath);

        $this->assertFileExists($outPath);

        $zip = new ZipArchive;
        $this->assertTrue($zip->open($outPath) === true);

        $xml = (string) $zip->getFromName('word/document.xml');
        $this->assertStringContainsString('BUG-2026-0001', $xml);
        $this->assertStringContainsString('BUG-2026-0002', $xml);
        $this->assertStringContainsString('BUG-2026-0003', $xml);
        $this->assertStringContainsString('Langkah reproduksi ke-8', $xml);

        // Confirm 4 real embedded images exist inside word/media/
        $mediaFiles = [];
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = $zip->getNameIndex($i);
            if ($name && str_starts_with($name, 'word/media/')) {
                $mediaFiles[] = $name;
            }
        }
        $zip->close();
        $this->assertCount(4, $mediaFiles);
    }

    public function test_exports_valid_multisheet_xlsx_with_sanitized_sheets_and_drawings(): void
    {
        $dataService = app(ReportDataService::class);
        $manager = app(ReportExportManager::class);

        $outPath = $this->tempOutDir.DIRECTORY_SEPARATOR.'test_report.xlsx';
        $payload = $dataService->buildPayload($this->buildConfig('xlsx'));
        $manager->exportToFile($payload, $outPath);

        $this->assertFileExists($outPath);

        $spreadsheet = IOFactory::load($outPath);
        $sheetNames = $spreadsheet->getSheetNames();

        // 4 core sheets + 3 module sheets = 7 total sheets
        $this->assertCount(7, $sheetNames);
        $this->assertSame('Summary', $sheetNames[0]);
        $this->assertSame('Bug Reports', $sheetNames[1]);
        $this->assertSame('Evidence', $sheetNames[2]);
        $this->assertSame('Testing Information', $sheetNames[3]);

        // Every sheet name must respect Excel's 31-char limit & forbidden characters
        foreach ($sheetNames as $name) {
            $this->assertLessThanOrEqual(31, mb_strlen($name));
            $this->assertDoesNotMatchRegularExpression('/[\\\\\/\?\*\[\]\:]/', $name);
        }

        // Evidence sheet must have 4 real embedded Drawing images!
        $evidenceSheet = $spreadsheet->getSheetByName('Evidence');
        $this->assertNotNull($evidenceSheet);
        $this->assertCount(4, $evidenceSheet->getDrawingCollection());

        // Bug Reports sheet has header + 3 bugs = 4 rows (alphabetical module order: Finance first -> BUG-2026-0003)
        $bugSheet = $spreadsheet->getSheetByName('Bug Reports');
        $this->assertNotNull($bugSheet);
        $this->assertSame('BUG-2026-0003', $bugSheet->getCell('A2')->getValue());
        $this->assertSame(4, $bugSheet->getHighestRow());
    }

    public function test_docx_stays_valid_xml_when_text_contains_markup_characters(): void
    {
        $title = 'Klik <Simpan> & batal "x"';
        BugReport::where('bug_code', 'BUG-2026-0001')->update([
            'title' => $title,
            'description' => "Log: \x1b[31m\x0B a < b && c > d",
        ]);
        $outPath = $this->tempOutDir.DIRECTORY_SEPARATOR.'escaped.docx';
        $config = array_merge($this->buildConfig('docx'), [
            'report_title' => 'Laporan A & B',
            'header_text' => 'Header <A> & B',
            'footer_text' => 'Footer <A> & B',
        ]);

        app(ReportExportManager::class)->exportToFile(app(ReportDataService::class)->buildPayload($config), $outPath);

        $zip = new ZipArchive;
        $this->assertTrue($zip->open($outPath));
        $documents = [];
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = (string) $zip->getNameIndex($i);
            if (str_ends_with($name, '.xml')) {
                $documents[$name] = new \DOMDocument;
                $this->assertTrue(@$documents[$name]->loadXML((string) $zip->getFromName($name)), "{$name} bukan XML valid.");
            }
        }
        $zip->close();
        $this->assertStringContainsString($title, $documents['word/document.xml']->textContent);
        $this->assertStringContainsString('Laporan A & B', $documents['word/document.xml']->textContent);
    }

    public function test_xlsx_keeps_text_starting_with_equals_sign_as_text(): void
    {
        $formula = '=HYPERLINK("http://example.test","klik")';
        BugReport::where('bug_code', 'BUG-2026-0003')->update([
            'title' => $formula,
            'actual_result' => '= total salah (',
            'build_number' => '1.10',
        ]);
        $outPath = $this->tempOutDir.DIRECTORY_SEPARATOR.'formula.xlsx';
        $config = array_merge($this->buildConfig('xlsx'), ['report_title' => '=1+1']);

        app(ReportExportManager::class)->exportToFile(app(ReportDataService::class)->buildPayload($config), $outPath);

        $spreadsheet = IOFactory::load($outPath);
        $bugSheet = $spreadsheet->getSheetByName('Bug Reports');
        $summarySheet = $spreadsheet->getSheetByName('Summary');
        foreach ([
            [$bugSheet->getCell('B2'), $formula],
            [$bugSheet->getCell('P2'), '= total salah ('],
            [$bugSheet->getCell('I2'), '1.10'],
            [$summarySheet->getCell('A1'), '=1+1'],
        ] as [$cell, $expected]) {
            $this->assertSame($expected, $cell->getValue());
            $this->assertSame(DataType::TYPE_STRING, $cell->getDataType());
        }
        $this->assertSame(DataType::TYPE_NUMERIC, $summarySheet->getCell('B9')->getDataType());
    }
}
