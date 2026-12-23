<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\BugReport;
use App\Models\Module;
use App\Models\TestSession;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class BugCodeFormatTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    private Module $hrModule;

    private Module $posModule;

    private Application $humvi;

    private Application $risiiv;

    private TestSession $iosPosSession;

    private TestSession $androidPosSession;

    private TestSession $webHrSession;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create(['preferences' => config('qa.defaults')]);
        $this->hrModule = Module::create(['code' => 'HR', 'name' => 'Human Resources']);
        $this->posModule = Module::create(['code' => 'POS', 'name' => 'Point of Sale']);

        $this->humvi = Application::create([
            'module_id' => $this->hrModule->id,
            'code' => 'HMV',
            'name' => 'Humvi',
        ]);
        $this->risiiv = Application::create([
            'module_id' => $this->posModule->id,
            'code' => 'RS',
            'name' => 'Riisiiv',
        ]);

        $this->iosPosSession = TestSession::create([
            'module_id' => $this->posModule->id,
            'application_id' => $this->risiiv->id,
            'session_code' => 'SES-2026-0001',
            'name' => 'Riisiiv iOS Sprint 1',
            'testing_date' => '2026-12-20',
            'platform' => 'ios',
            'environment' => 'pre_production',
        ]);
        $this->androidPosSession = TestSession::create([
            'module_id' => $this->posModule->id,
            'application_id' => $this->risiiv->id,
            'session_code' => 'SES-2026-0002',
            'name' => 'Riisiiv Android Sprint 1',
            'testing_date' => '2026-12-20',
            'platform' => 'android',
            'environment' => 'pre_production',
        ]);
        $this->webHrSession = TestSession::create([
            'module_id' => $this->hrModule->id,
            'application_id' => null,
            'session_code' => 'SES-2026-0003',
            'name' => 'HR Web Sprint 1',
            'testing_date' => '2026-12-20',
            'platform' => 'website',
            'environment' => 'pre_production',
        ]);
    }

    private function createBug(
        string $code,
        TestSession $session,
        ?string $suspectedArea = 'frontend',
        ?string $initial = 'A',
        string $date = '2026-12-20',
    ): BugReport {
        return BugReport::create([
            'bug_code' => $code,
            'reporter_initial' => $initial,
            'module_id' => $session->module_id,
            'application_id' => $session->application_id,
            'test_session_id' => $session->id,
            'discovered_date' => $date,
            'platform' => $session->platform,
            'environment' => 'pre_production',
            'title' => "Bug {$code}",
            'description' => 'Desc',
            'expected_result' => 'Expected',
            'actual_result' => 'Actual',
            'suspected_area' => $suspectedArea,
            'severity' => 'medium',
            'priority' => 'medium',
            'status' => 'open',
        ]);
    }

    public function test_guest_cannot_update_bug_code_format(): void
    {
        $this->put('/settings/bug-code-format', [
            'initial' => 'A',
        ])->assertRedirect('/login');
    }

    public function test_validates_bug_code_format_inputs_and_required_suspected_area(): void
    {
        $this->actingAs($this->user)
            ->put('/settings/bug-code-format', [
                'initial' => 'A-1!',
                'platform_codes' => ['website' => '', 'ios' => 'APP', 'android' => 'APK'],
                'area_codes' => [
                    'frontend' => 'FE',
                    'backend' => 'BE',
                    'database' => 'DB',
                    'api_integration' => 'API',
                    'infrastructure' => 'INF',
                    'unknown' => 'UNK',
                ],
                'digits' => 2,
            ])
            ->assertSessionHasErrors(['initial', 'platform_codes.website', 'digits']);

        // Creating bug without suspected_area must fail validation
        $this->actingAs($this->user)
            ->post('/bug-reports', [
                'module_id' => $this->webHrSession->module_id,
                'application_id' => null,
                'test_session_id' => $this->webHrSession->id,
                'discovered_date' => '2026-12-20',
                'title' => 'Missing Area',
                'description' => 'Desc',
                'expected_result' => 'Expected',
                'actual_result' => 'Actual',
                'severity' => 'medium',
                'priority' => 'medium',
                'status' => 'open',
            ])
            ->assertSessionHasErrors(['suspected_area']);
    }

    public function test_generates_exact_requested_bug_code_format(): void
    {
        $postBug = function (TestSession $session, string $initial, string $area, string $title, string $date = '2026-12-20') {
            return $this->actingAs($this->user)->post('/bug-reports', [
                'reporter_initial' => $initial,
                'module_id' => $session->module_id,
                'application_id' => $session->application_id,
                'test_session_id' => $session->id,
                'discovered_date' => $date,
                'title' => $title,
                'description' => 'Desc',
                'expected_result' => 'Expected',
                'actual_result' => 'Actual',
                'suspected_area' => $area,
                'severity' => 'medium',
                'priority' => 'medium',
                'status' => 'open',
            ])->assertSessionHas('success');
        };

        $postBug($this->webHrSession, 'A', 'frontend', 'HR Web FE 1');
        $postBug($this->iosPosSession, 'A', 'frontend', 'POS iOS FE 1');
        $postBug($this->androidPosSession, 'Z', 'backend', 'POS Android BE 1');
        $postBug($this->iosPosSession, 'Z', 'frontend', 'POS iOS FE 2');
        $postBug($this->iosPosSession, 'A', 'frontend', 'POS iOS FE Jan 27', '2027-01-05');

        $this->assertDatabaseHas('bug_reports', ['bug_code' => 'A-HRWEBFE26120001', 'title' => 'HR Web FE 1']);
        $this->assertDatabaseHas('bug_reports', ['bug_code' => 'A-POSAPPFE26120001', 'title' => 'POS iOS FE 1']);
        $this->assertDatabaseHas('bug_reports', ['bug_code' => 'Z-POSAPKBE26120001', 'title' => 'POS Android BE 1']);
        // Sequence increments within same {MOD}{PLAT}{AREA}{YYMM} group even across initials
        $this->assertDatabaseHas('bug_reports', ['bug_code' => 'Z-POSAPPFE26120002', 'title' => 'POS iOS FE 2']);
        // New month resets sequence to 0001
        $this->assertDatabaseHas('bug_reports', ['bug_code' => 'A-POSAPPFE27010001', 'title' => 'POS iOS FE Jan 27']);
    }

    public function test_bulk_apply_converts_legacy_and_null_area_codes_safely_and_handles_collisions(): void
    {
        $trashed = $this->createBug('A-HRWEBFE26120001', $this->webHrSession, 'frontend', 'A');
        $trashed->delete();

        $legacyWeb = $this->createBug('HR-WEB-2026-0001', $this->webHrSession, 'frontend', 'A');
        $nullAreaWeb = $this->createBug('HR-WEB-2026-0002', $this->webHrSession, null, 'Z');
        $legacyIos = $this->createBug('PS-IOS-2026-0003', $this->iosPosSession, 'frontend', 'A');

        // Keep each bug's own initial (apply_initial_to_all = false) and resequence
        $this->actingAs($this->user)
            ->put('/settings/bug-code-format', [
                'initial' => 'Q',
                'platform_codes' => ['website' => 'WEB', 'ios' => 'APP', 'android' => 'APK'],
                'area_codes' => [
                    'frontend' => 'FE',
                    'backend' => 'BE',
                    'database' => 'DB',
                    'api_integration' => 'API',
                    'infrastructure' => 'INF',
                    'unknown' => 'UNK',
                ],
                'digits' => 4,
                'apply_initial_to_all' => false,
                'resequence' => true,
            ])
            ->assertSessionHas('success');

        $this->assertSame('A-HRWEBFE26120001', $legacyWeb->fresh()->bug_code);
        $this->assertSame('Z-HRWEBUNK26120001', $nullAreaWeb->fresh()->bug_code);
        $this->assertSame('A-POSAPPFE26120001', $legacyIos->fresh()->bug_code);
        $this->assertStringStartsWith('DEL-', $trashed->fresh()->bug_code);

        // Now apply default initial 'Q' to all bugs
        $this->actingAs($this->user)
            ->put('/settings/bug-code-format', [
                'initial' => 'q',
                'platform_codes' => ['website' => 'WEB', 'ios' => 'APP', 'android' => 'APK'],
                'area_codes' => [
                    'frontend' => 'FE',
                    'backend' => 'BE',
                    'database' => 'DB',
                    'api_integration' => 'API',
                    'infrastructure' => 'INF',
                    'unknown' => 'UNK',
                ],
                'digits' => 4,
                'apply_initial_to_all' => true,
                'resequence' => false,
            ])
            ->assertSessionHas('success');

        $this->assertSame('Q-HRWEBFE26120001', $legacyWeb->fresh()->bug_code);
        $this->assertSame('Q-HRWEBUNK26120001', $nullAreaWeb->fresh()->bug_code);
        $this->assertSame('Q-POSAPPFE26120001', $legacyIos->fresh()->bug_code);

        $this->assertSame(
            1,
            (int) DB::table('id_sequences')
                ->where('prefix', 'BUG_POSAPPFE')
                ->where('year', 2612)
                ->value('last_number')
        );

        $this->actingAs($this->user)
            ->get('/settings')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Settings')
                ->where('preferences.bug_code_format.initial', 'Q')
                ->where('preferences.bug_code_format.platform_codes.ios', 'APP')
                ->where('preferences.bug_code_format.platform_codes.android', 'APK')
                ->where('bugCodeStats.active_count', 3)
                ->where('bugCodeStats.missing_area_count', 1)
            );
    }
}
