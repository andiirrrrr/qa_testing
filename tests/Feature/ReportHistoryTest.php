<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\BugReport;
use App\Models\Module;
use App\Models\QaReport;
use App\Models\TestSession;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ReportHistoryTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    private BugReport $bug;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');

        $this->user = User::factory()->create(['preferences' => config('qa.defaults')]);
        $module = Module::create(['name' => 'Inventory']);
        $app = Application::create(['module_id' => $module->id, 'code' => 'ERP-01', 'name' => 'ERP Snapshot']);
        $session = TestSession::create([
            'module_id' => $module->id,
            'application_id' => $app->id,
            'session_code' => 'SES-2026-0001',
            'name' => 'Snapshot Session',
            'testing_date' => '2026-12-20',
            'platform' => 'website',
            'environment' => 'pre_production',
        ]);

        $this->bug = BugReport::create([
            'bug_code' => 'BUG-2026-0001',
            'application_id' => $app->id,
            'test_session_id' => $session->id,
            'module_id' => $module->id,
            'discovered_date' => '2026-12-20',
            'platform' => 'website',
            'environment' => 'pre_production',
            'title' => 'Original Title Before Edit',
            'description' => 'Original description.',
            'expected_result' => 'Expected',
            'actual_result' => 'Actual',
            'severity' => 'critical',
            'priority' => 'high',
            'status' => 'open',
        ]);
    }

    public function test_guest_cannot_access_report_history(): void
    {
        $this->get('/report-history')->assertRedirect('/login');
    }

    public function test_export_saves_immutable_snapshot_unaffected_by_bug_edit_or_delete(): void
    {
        $exportRes = $this->actingAs($this->user)
            ->post('/report-builder/export', [
                'filters' => [],
                'selection_mode' => 'all',
                'report_title' => 'Laporan Snapshot Test',
                'report_description' => 'Deskripsi snapshot',
                'report_type' => 'individual',
                'export_format' => 'pdf',
                'include_summary' => true,
                'include_testing_info' => true,
                'include_bug_details' => true,
                'include_reproduction_steps' => true,
                'include_initial_analysis' => true,
                'include_device_info' => true,
                'include_evidence' => true,
                'orientation' => 'portrait',
                'page_break_per_module' => true,
                'page_break_per_bug' => false,
                'evidence_layout' => 'two_per_row',
                'header_text' => 'Header',
                'footer_text' => 'Footer',
                'show_page_number' => true,
            ]);

        $exportRes->assertOk()
            ->assertHeader('X-Report-Code', 'RPT-2026-0001');

        $report = QaReport::firstOrFail();
        $this->assertSame('RPT-2026-0001', $report->report_code);
        $this->assertGreaterThan(0, $report->file_size);
        Storage::disk('local')->assertExists($report->file_path);

        $originalFileHash = sha1((string) Storage::disk('local')->get($report->file_path));

        // Now mutate AND soft-delete the original bug!
        $this->bug->update(['title' => 'MUTATED TITLE', 'severity' => 'low']);
        $this->bug->delete();

        // Snapshot metadata AND physical file MUST remain completely intact
        $report->refresh();
        $this->assertSame('Original Title Before Edit', $report->selected_bug_ids[0]['title']);
        $this->assertSame(1, $report->snapshot_summary['total_bugs']);
        $this->assertSame(1, $report->snapshot_summary['by_severity']['critical']);
        $this->assertSame(
            $originalFileHash,
            sha1((string) Storage::disk('local')->get($report->file_path)),
        );

        // History index, filter, show, and redownload work without exposing file_path
        $this->actingAs($this->user)
            ->get('/report-history?export_format=pdf&application=ERP+Snapshot')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('ReportHistory/Index')
                ->has('reports.data', 1)
                ->where('reports.data.0.report_code', 'RPT-2026-0001')
                ->missing('reports.data.0.file_path')
            );

        $this->actingAs($this->user)
            ->get("/report-history/{$report->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('ReportHistory/Show')
                ->where('fileExists', true)
                ->missing('report.file_path')
            );

        $this->actingAs($this->user)
            ->get("/report-history/{$report->id}/download")
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');

        // Loading into builder pre-fills config cleanly without overwriting old report
        $this->actingAs($this->user)
            ->get("/report-builder?load_report={$report->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('ReportBuilder/Index')
                ->where('loadedConfig.source_report_code', 'RPT-2026-0001')
                ->where('loadedConfig.report_title', 'Laporan Snapshot Test')
            );

        // Dashboard shows live report count and recent list
        $this->actingAs($this->user)
            ->get('/')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('summary.counts.reports', 1)
                ->has('summary.recent_reports', 1)
            );

        // Delete removes DB record (soft) and deletes physical snapshot file
        $path = $report->file_path;
        $this->actingAs($this->user)
            ->delete("/report-history/{$report->id}")
            ->assertRedirect('/report-history')
            ->assertSessionHas('success');

        $this->assertSoftDeleted('qa_reports', ['id' => $report->id]);
        Storage::disk('local')->assertMissing($path);
    }
}
