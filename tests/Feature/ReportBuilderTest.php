<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\BugEvidence;
use App\Models\BugReport;
use App\Models\Module;
use App\Models\TestSession;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ReportBuilderTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    private Module $modInventory;

    private Module $modSales;

    private BugReport $bugInv;

    private BugReport $bugSales;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create(['preferences' => config('qa.defaults')]);
        $this->modInventory = Module::create(['name' => 'Inventory']);
        $this->modSales = Module::create(['name' => 'Sales']);
        $appInv = Application::create(['module_id' => $this->modInventory->id, 'code' => 'INV-01', 'name' => 'Risiiv']);
        $appSales = Application::create(['module_id' => $this->modSales->id, 'code' => 'SLS-01', 'name' => 'Cash']);

        $session = TestSession::create([
            'module_id' => $this->modInventory->id,
            'application_id' => $appInv->id,
            'session_code' => 'SES-2026-0001',
            'name' => 'Sprint 12',
            'testing_date' => '2026-12-20',
            'platform' => 'website',
            'environment' => 'pre_production',
            'app_version' => '2.4.0',
            'build_number' => '240',
        ]);

        $this->bugInv = BugReport::create([
            'bug_code' => 'BUG-2026-0001',
            'application_id' => $appInv->id,
            'test_session_id' => $session->id,
            'module_id' => $this->modInventory->id,
            'discovered_date' => '2026-12-18',
            'platform' => 'website',
            'environment' => 'pre_production',
            'app_version' => '2.4.0',
            'build_number' => '240',
            'title' => 'Stock Save Error',
            'description' => 'Desc 1',
            'expected_result' => 'Exp 1',
            'actual_result' => 'Act 1',
            'severity' => 'critical',
            'priority' => 'high',
            'status' => 'open',
        ]);
        $this->bugInv->steps()->create(['step_number' => 1, 'instruction' => 'Open Inventory']);

        BugEvidence::create([
            'bug_report_id' => $this->bugInv->id,
            'title' => 'Error Shot',
            'caption' => 'Tampilan error',
            'original_file_name' => 'err.png',
            'stored_file_name' => 'uuid.webp',
            'file_path' => 'evidences/1/1/uuid.webp',
            'original_format' => 'png',
            'stored_format' => 'webp',
            'mime_type' => 'image/webp',
            'original_size' => 100000,
            'compressed_size' => 40000,
            'width' => 1280,
            'height' => 720,
            'sort_order' => 1,
            'optimization_status' => 'completed',
        ]);

        $this->bugSales = BugReport::create([
            'bug_code' => 'BUG-2026-0002',
            'application_id' => $appSales->id,
            'test_session_id' => $session->id,
            'module_id' => $this->modSales->id,
            'discovered_date' => '2026-12-20',
            'platform' => 'android',
            'environment' => 'production',
            'app_version' => '2.5.0',
            'build_number' => '250',
            'title' => 'Invoice Total Wrong',
            'description' => 'Desc 2',
            'expected_result' => 'Exp 2',
            'actual_result' => 'Act 2',
            'severity' => 'low',
            'priority' => 'low',
            'status' => 'fixed',
        ]);
    }

    public function test_guest_cannot_access_report_builder(): void
    {
        $this->get('/report-builder')->assertRedirect('/login');
        $this->postJson('/report-builder/match', [])->assertUnauthorized();
        $this->postJson('/report-builder/preview', [])->assertUnauthorized();
    }

    public function test_report_builder_page_and_combined_filters(): void
    {
        $this->actingAs($this->user)
            ->get('/report-builder')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('ReportBuilder/Index')
                ->has('filterOptions.applications', 2)
                ->has('filterOptions.modules', 2)
                ->has('filterOptions.appVersions', 2)
            );

        // Combined filter matches only bugInv
        $this->actingAs($this->user)
            ->postJson('/report-builder/match', [
                'platform' => 'website',
                'environment' => 'pre_production',
                'app_version' => '2.4.0',
                'severities' => ['critical'],
                'priorities' => ['high'],
                'statuses' => ['open'],
                'date_from' => '2026-12-15',
                'date_to' => '2026-12-19',
                'bug_code' => '0001',
            ])
            ->assertOk()
            ->assertJsonPath('total', 1)
            ->assertJsonPath('bugs.0.bug_code', 'BUG-2026-0001');
    }

    public function test_bugs_are_ordered_by_priority_then_severity(): void
    {
        $makeBug = fn (string $code, string $priority, string $severity) => $this->bugInv
            ->replicate()
            ->fill(['bug_code' => $code, 'priority' => $priority, 'severity' => $severity])
            ->save();
        $makeBug('BUG-2026-0000', 'medium', 'critical');
        $makeBug('BUG-2026-0003', 'high', 'low');

        $expected = ['BUG-2026-0001', 'BUG-2026-0003', 'BUG-2026-0000'];
        $filters = ['module_ids' => [$this->modInventory->id]];

        $match = $this->actingAs($this->user)
            ->postJson('/report-builder/match', $filters)
            ->assertOk();
        $preview = $this->actingAs($this->user)
            ->postJson('/report-builder/preview', [
                'filters' => $filters,
                'selection_mode' => 'all',
                'report_type' => 'individual',
                'export_format' => 'pdf',
                'orientation' => 'portrait',
                'evidence_layout' => 'two_per_row',
            ])
            ->assertOk();

        $this->assertSame($expected, $match->json('bugs.*.bug_code'));
        $this->assertSame($expected, $preview->json('preview.bugs.*.bug_code'));
    }

    public function test_preview_respects_selection_mode_custom_module_order_and_hides_paths(): void
    {
        // All matching with custom module order: Sales BEFORE Inventory
        $this->actingAs($this->user)
            ->postJson('/report-builder/preview', [
                'filters' => [],
                'selection_mode' => 'all',
                'module_order' => [$this->modSales->id, $this->modInventory->id],
                'report_title' => 'Laporan Sprint 12',
                'report_type' => 'individual',
                'export_format' => 'pdf',
                'orientation' => 'landscape',
                'page_break_per_module' => true,
                'evidence_layout' => 'two_per_row',
                'include_summary' => true,
                'include_evidence' => true,
            ])
            ->assertOk()
            ->assertJsonPath('preview.meta.report_title', 'Laporan Sprint 12')
            ->assertJsonPath('preview.summary.total_bugs', 2)
            ->assertJsonPath('preview.summary.total_evidences', 1)
            ->assertJsonPath('preview.modules_grouped.0.module_name', 'Sales')
            ->assertJsonPath('preview.modules_grouped.1.module_name', 'Inventory')
            ->assertJsonPath('preview.bugs.0.bug_code', 'BUG-2026-0002')
            ->assertJsonPath('preview.bugs.1.bug_code', 'BUG-2026-0001')
            ->assertJsonMissingPath('preview.evidences.0.file_path');

        // Selected Bugs mode includes only chosen bug
        $this->actingAs($this->user)
            ->postJson('/report-builder/preview', [
                'filters' => [],
                'selection_mode' => 'selected',
                'selected_bug_ids' => [$this->bugInv->id],
                'report_type' => 'summary',
                'export_format' => 'xlsx',
                'orientation' => 'portrait',
                'evidence_layout' => 'one_per_row',
            ])
            ->assertOk()
            ->assertJsonPath('preview.summary.total_bugs', 1)
            ->assertJsonPath('preview.bugs.0.id', $this->bugInv->id)
            ->assertJsonPath('preview.meta.export_format', 'xlsx');
    }
}
