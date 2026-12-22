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

    private TestSession $iosHumviSession;

    private TestSession $iosRisiivSession;

    private TestSession $androidHumviSession;

    private TestSession $webHrSession;

    private TestSession $webPosSession;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create(['preferences' => config('qa.defaults')]);
        $this->hrModule = Module::create(['code' => 'HR', 'name' => 'Human Resources']);
        $this->posModule = Module::create(['code' => null, 'name' => 'Point of Sale']); // auto -> POS

        $this->humvi = Application::create([
            'module_id' => $this->hrModule->id,
            'code' => 'HMV',
            'name' => 'Humvi',
        ]);
        $this->risiiv = Application::create([
            'module_id' => $this->posModule->id,
            'code' => null, // auto -> RII
            'name' => 'Riisiiv',
        ]);

        $this->iosHumviSession = TestSession::create([
            'module_id' => $this->hrModule->id,
            'application_id' => $this->humvi->id,
            'session_code' => 'SES-2026-0001',
            'name' => 'Humvi iOS Sprint 1',
            'testing_date' => '2026-12-20',
            'platform' => 'ios',
            'environment' => 'pre_production',
        ]);
        $this->iosRisiivSession = TestSession::create([
            'module_id' => $this->posModule->id,
            'application_id' => $this->risiiv->id,
            'session_code' => 'SES-2026-0002',
            'name' => 'Riisiiv iOS Sprint 1',
            'testing_date' => '2026-12-20',
            'platform' => 'ios',
            'environment' => 'pre_production',
        ]);
        $this->androidHumviSession = TestSession::create([
            'module_id' => $this->hrModule->id,
            'application_id' => $this->humvi->id,
            'session_code' => 'SES-2026-0003',
            'name' => 'Humvi Android Sprint 1',
            'testing_date' => '2026-12-20',
            'platform' => 'android',
            'environment' => 'pre_production',
        ]);
        $this->webHrSession = TestSession::create([
            'module_id' => $this->hrModule->id,
            'application_id' => null,
            'session_code' => 'SES-2026-0004',
            'name' => 'HR Web Sprint 1',
            'testing_date' => '2026-12-20',
            'platform' => 'website',
            'environment' => 'pre_production',
        ]);
        $this->webPosSession = TestSession::create([
            'module_id' => $this->posModule->id,
            'application_id' => null,
            'session_code' => 'SES-2026-0005',
            'name' => 'POS Web Sprint 1',
            'testing_date' => '2026-12-20',
            'platform' => 'website',
            'environment' => 'pre_production',
        ]);
    }

    private function createBug(string $code, TestSession $session, string $date = '2026-12-20'): BugReport
    {
        return BugReport::create([
            'bug_code' => $code,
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
            'severity' => 'medium',
            'priority' => 'medium',
            'status' => 'open',
        ]);
    }

    public function test_guest_cannot_update_bug_code_format(): void
    {
        $this->put('/settings/bug-code-format', [
            'platform' => 'ios',
            'prefix' => 'IOS',
            'separator' => '-',
            'include_entity_code' => true,
            'include_year' => true,
            'digits' => 4,
        ])->assertRedirect('/login');
    }

    public function test_validates_bug_code_format_inputs(): void
    {
        $this->actingAs($this->user)
            ->put('/settings/bug-code-format', [
                'platform' => 'desktop',
                'prefix' => 'BAD/PREFIX!',
                'separator' => '/',
                'include_entity_code' => true,
                'include_year' => true,
                'digits' => 2,
            ])
            ->assertSessionHasErrors(['platform', 'prefix', 'separator', 'digits']);
    }

    public function test_option_one_includes_app_code_for_mobile_and_module_code_for_website(): void
    {
        // Create bugs via HTTP endpoint to verify real automatic generation
        $postBug = function (TestSession $session, string $title) {
            return $this->actingAs($this->user)->post('/bug-reports', [
                'module_id' => $session->module_id,
                'application_id' => $session->application_id,
                'test_session_id' => $session->id,
                'discovered_date' => '2026-12-20',
                'title' => $title,
                'description' => 'Desc',
                'expected_result' => 'Expected',
                'actual_result' => 'Actual',
                'severity' => 'medium',
                'priority' => 'medium',
                'status' => 'open',
            ])->assertSessionHas('success');
        };

        $postBug($this->iosHumviSession, 'Humvi iOS Bug 1');
        $postBug($this->iosRisiivSession, 'Riisiiv iOS Bug 1');
        $postBug($this->androidHumviSession, 'Humvi Android Bug 1');
        $postBug($this->webHrSession, 'HR Web Bug 1');
        $postBug($this->webPosSession, 'POS Web Bug 1');

        // Explicit app code HMV, auto app code RII, explicit module code HR, auto module code PS (Point of Sale)
        $this->assertDatabaseHas('bug_reports', ['bug_code' => 'HMV-IOS-2026-0001', 'title' => 'Humvi iOS Bug 1']);
        $this->assertDatabaseHas('bug_reports', ['bug_code' => 'RII-IOS-2026-0001', 'title' => 'Riisiiv iOS Bug 1']);
        $this->assertDatabaseHas('bug_reports', ['bug_code' => 'HMV-AND-2026-0001', 'title' => 'Humvi Android Bug 1']);
        $this->assertDatabaseHas('bug_reports', ['bug_code' => 'HR-WEB-2026-0001', 'title' => 'HR Web Bug 1']);
        $this->assertDatabaseHas('bug_reports', ['bug_code' => 'PS-WEB-2026-0001', 'title' => 'POS Web Bug 1']);

        // Customize Website format to underscore without year (e.g. HR_WEBSITE_001)
        $this->actingAs($this->user)
            ->put('/settings/bug-code-format', [
                'platform' => 'website',
                'prefix' => 'WEBSITE',
                'separator' => '_',
                'include_entity_code' => true,
                'include_year' => false,
                'digits' => 3,
                'resequence' => false,
            ])
            ->assertSessionHas('success');

        $this->assertDatabaseHas('bug_reports', ['bug_code' => 'HR_WEBSITE_001', 'title' => 'HR Web Bug 1']);
        $this->assertDatabaseHas('bug_reports', ['bug_code' => 'PS_WEBSITE_001', 'title' => 'POS Web Bug 1']);
        // Mobile bugs remain untouched
        $this->assertDatabaseHas('bug_reports', ['bug_code' => 'HMV-IOS-2026-0001', 'title' => 'Humvi iOS Bug 1']);

        // Next HR Website bug increments only the HR Website counter -> 002
        $postBug($this->webHrSession, 'HR Web Bug 2');
        $this->assertDatabaseHas('bug_reports', ['bug_code' => 'HR_WEBSITE_002', 'title' => 'HR Web Bug 2']);

        $this->actingAs($this->user)
            ->get('/settings')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Settings')
                ->where('preferences.bug_code_formats.ios.include_entity_code', true)
                ->where('preferences.bug_code_formats.website.prefix', 'WEBSITE')
                ->where('bugCodePlatformStats.ios.active_count', 2)
                ->where('bugCodePlatformStats.website.active_count', 3)
            );
    }

    public function test_toggling_entity_code_off_and_resequencing_avoids_collisions(): void
    {
        $androidBug = $this->createBug('ISSUE-0001', $this->androidHumviSession);
        $trashed = $this->createBug('WEB-2026-0001', $this->webHrSession);
        $trashed->delete();

        $webA = $this->createBug('HR-WEB-2026-0003', $this->webHrSession, '2026-12-20');
        $webB = $this->createBug('POS-WEB-2026-0004', $this->webPosSession, '2026-12-21');

        // Turn OFF entity code for Website and resequence keeping WEB-2026-XXXX
        $this->actingAs($this->user)
            ->put('/settings/bug-code-format', [
                'platform' => 'website',
                'prefix' => 'WEB',
                'separator' => '-',
                'include_entity_code' => false,
                'include_year' => true,
                'digits' => 4,
                'resequence' => true,
            ])
            ->assertSessionHas('success');

        $this->assertSame('WEB-2026-0001', $webA->fresh()->bug_code);
        $this->assertSame('WEB-2026-0002', $webB->fresh()->bug_code);
        $this->assertStringStartsWith('DEL-', $trashed->fresh()->bug_code);

        // Switching Website to the same prefix/format as Android must skip ISSUE-0001
        $this->actingAs($this->user)
            ->put('/settings/bug-code-format', [
                'platform' => 'website',
                'prefix' => 'ISSUE',
                'separator' => '-',
                'include_entity_code' => false,
                'include_year' => false,
                'digits' => 4,
                'resequence' => true,
            ])
            ->assertSessionHas('success');

        $this->assertSame('ISSUE-0001', $androidBug->fresh()->bug_code);
        $this->assertSame('ISSUE-0002', $webA->fresh()->bug_code);
        $this->assertSame('ISSUE-0003', $webB->fresh()->bug_code);
        $this->assertSame(
            3,
            (int) DB::table('id_sequences')
                ->where('prefix', 'BUG_WEB')
                ->where('year', 0)
                ->value('last_number')
        );
    }
}
