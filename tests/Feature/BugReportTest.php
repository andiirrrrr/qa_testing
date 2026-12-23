<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\BugReport;
use App\Models\Module;
use App\Models\TestSession;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class BugReportTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    private Module $pos;

    private Module $finance;

    private Application $risiiv;

    private Application $cash;

    private TestSession $sessionPos;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        $this->pos = Module::create(['name' => 'POS']);
        $this->finance = Module::create(['name' => 'Finance & Accounting']);

        $this->risiiv = Application::create([
            'module_id' => $this->pos->id,
            'code' => 'RS-01',
            'name' => 'Risiiv',
        ]);
        $this->cash = Application::create([
            'module_id' => $this->finance->id,
            'code' => 'CSH-01',
            'name' => 'Cash',
        ]);

        $this->sessionPos = TestSession::create([
            'module_id' => $this->pos->id,
            'application_id' => $this->risiiv->id,
            'session_code' => 'SES-2026-0001',
            'name' => 'Regression POS Pre-Prod',
            'testing_date' => '2026-12-20',
            'platform' => 'android',
            'environment' => 'pre_production',
            'app_version' => '2.4.0',
            'build_number' => '240',
        ]);
    }

    public function test_guest_cannot_access_bug_reports(): void
    {
        $this->get('/bug-reports')->assertRedirect('/login');
        $this->get('/bug-reports/create')->assertRedirect('/login');
        $this->post('/bug-reports', [])->assertRedirect('/login');
    }

    public function test_bug_report_validates_module_application_session_chain(): void
    {
        $this->actingAs($this->user)
            ->post('/bug-reports', [
                'module_id' => $this->pos->id,
                'application_id' => $this->cash->id,
                'test_session_id' => $this->sessionPos->id,
                'discovered_date' => '2026-12-20',
                'title' => 'Mismatch hierarchy',
                'description' => 'Desc',
                'expected_result' => 'Expected',
                'actual_result' => 'Actual',
                'severity' => 'high',
                'priority' => 'medium',
                'status' => 'open',
            ])
            ->assertSessionHasErrors(['application_id', 'test_session_id', 'suspected_area']);
    }

    public function test_bug_report_inherits_context_generates_code_and_saves_ordered_steps(): void
    {
        $response = $this->actingAs($this->user)
            ->post('/bug-reports', [
                'module_id' => $this->pos->id,
                'application_id' => $this->risiiv->id,
                'test_session_id' => $this->sessionPos->id,
                'discovered_date' => '2026-12-20',
                'is_context_overridden' => false,
                'platform' => 'ios', // ignored when override=false
                'title' => 'Struk POS gagal cetak',
                'description' => 'Saat menekan tombol cetak muncul error.',
                'expected_result' => 'Struk tercetak.',
                'actual_result' => 'Error timeout.',
                'suspected_area' => 'api_integration',
                'severity' => 'critical',
                'priority' => 'high',
                'status' => 'open',
                'steps' => [
                    ['instruction' => 'Buka Risiiv.'],
                    ['instruction' => 'Selesaikan transaksi.'],
                    ['instruction' => ''],
                    ['instruction' => 'Tekan Cetak Struk.'],
                ],
            ]);

        $bug = BugReport::firstOrFail();
        $response->assertRedirect("/bug-reports/{$bug->id}");

        // Module POS -> POS, platform android -> APK, suspected_area api_integration -> API, 2026-12 -> 2612
        $this->assertSame('A-POSAPKAPI26120001', $bug->bug_code);
        $this->assertSame('A', $bug->reporter_initial);
        $this->assertSame($this->pos->id, $bug->module_id);
        $this->assertSame($this->risiiv->id, $bug->application_id);
        $this->assertSame('android', $bug->platform);
        $this->assertSame('pre_production', $bug->environment);
        $this->assertSame('2.4.0', $bug->app_version);
        $this->assertDatabaseCount('bug_steps', 3);

        // Guards prevent deleting linked session, app, or module
        $this->actingAs($this->user)->delete("/test-sessions/{$this->sessionPos->id}")->assertSessionHas('error');
        $this->actingAs($this->user)->delete("/applications/{$this->risiiv->id}")->assertSessionHas('error');
        $this->actingAs($this->user)->delete("/modules/{$this->pos->id}")->assertSessionHas('error');

        $this->actingAs($this->user)
            ->get("/bug-reports/{$bug->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('BugReports/Show')
                ->where('bugReport.module.name', 'POS')
                ->where('bugReport.application.name', 'Risiiv')
                ->has('bugReport.steps', 3)
            );
    }

    public function test_override_update_duplicate_filter_and_delete(): void
    {
        $this->actingAs($this->user)->post('/bug-reports', [
            'reporter_initial' => 'z',
            'module_id' => $this->pos->id,
            'application_id' => $this->risiiv->id,
            'test_session_id' => $this->sessionPos->id,
            'discovered_date' => '2026-12-20',
            'is_context_overridden' => true,
            'platform' => 'ios',
            'environment' => 'production',
            'app_version' => '3.0.0',
            'title' => 'Crash di iOS',
            'description' => 'Force close.',
            'expected_result' => 'Berjalan normal.',
            'actual_result' => 'Force close.',
            'suspected_area' => 'backend',
            'severity' => 'high',
            'priority' => 'low',
            'status' => 'retest',
            'steps' => [
                ['instruction' => 'Buka kasir.'],
                ['instruction' => 'Klik bayar.'],
            ],
        ]);

        $bug = BugReport::firstOrFail();

        $this->sessionPos->refresh();
        $this->assertSame('Z-POSAPPBE26120001', $bug->bug_code);
        $this->assertSame('Z', $bug->reporter_initial);
        $this->assertSame('android', $this->sessionPos->platform);
        $this->assertSame('ios', $bug->platform);
        $this->assertTrue($bug->is_context_overridden);

        $dupResponse = $this->actingAs($this->user)->post("/bug-reports/{$bug->id}/duplicate");
        $dup = BugReport::where('id', '!=', $bug->id)->firstOrFail();
        $dupResponse->assertRedirect("/bug-reports/{$dup->id}/edit");
        $this->assertSame('Z-POSAPPBE26120002', $dup->bug_code);
        $this->assertSame(2, $dup->steps()->count());

        $this->actingAs($this->user)
            ->post('/bug-reports', [
                'reporter_initial' => 'A',
                'module_id' => $this->pos->id,
                'application_id' => null,
                'test_session_id' => TestSession::create([
                    'module_id' => $this->pos->id,
                    'application_id' => null,
                    'session_code' => 'SES-2026-0099',
                    'name' => 'Website Regression POS',
                    'testing_date' => '2026-12-22',
                    'platform' => 'website',
                    'environment' => 'production',
                ])->id,
                'discovered_date' => '2026-12-22',
                'is_context_overridden' => false,
                'title' => 'Tampilan tabel web terpotong',
                'description' => 'Overflow di layar laptop.',
                'expected_result' => 'Responsif.',
                'actual_result' => 'Terpotong.',
                'suspected_area' => 'frontend',
                'severity' => 'medium',
                'priority' => 'medium',
                'status' => 'open',
            ])
            ->assertSessionHas('success');

        $webBug = BugReport::where('title', 'Tampilan tabel web terpotong')->firstOrFail();
        $this->assertSame('A-POSWEBFE26120001', $webBug->bug_code);
        $this->assertNull($webBug->application_id);
        $this->assertSame($this->pos->id, $webBug->module_id);

        $this->actingAs($this->user)->put("/bug-reports/{$dup->id}", [
            'reporter_initial' => 'Z',
            'module_id' => $this->pos->id,
            'application_id' => $this->risiiv->id,
            'test_session_id' => $this->sessionPos->id,
            'discovered_date' => '2026-12-20',
            'is_context_overridden' => false,
            'title' => 'Updated Copy',
            'description' => 'Desc',
            'expected_result' => 'Exp',
            'actual_result' => 'Act',
            'suspected_area' => 'backend',
            'severity' => 'low',
            'priority' => 'medium',
            'status' => 'fixed',
            'steps' => [
                ['instruction' => 'Klik bayar.'],
                ['instruction' => 'Buka kasir.'],
            ],
        ])->assertRedirect("/bug-reports/{$dup->id}");

        // Turning off override switched platform from ios -> android, so code updates to APK
        $this->assertSame('Z-POSAPKBE26120001', $dup->fresh()->bug_code);

        $this->assertSame(
            ['Klik bayar.', 'Buka kasir.'],
            $dup->fresh()->steps()->pluck('instruction')->all(),
        );

        $this->actingAs($this->user)
            ->get("/bug-reports?module_id={$this->pos->id}&severity=high&priority=low")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('BugReports/Index')
                ->has('bugReports.data', 1)
                ->where('bugReports.data.0.id', $bug->id)
            );

        $this->actingAs($this->user)
            ->delete("/bug-reports/{$dup->id}")
            ->assertRedirect('/bug-reports');
        $this->assertSoftDeleted('bug_reports', ['id' => $dup->id]);
    }
}
