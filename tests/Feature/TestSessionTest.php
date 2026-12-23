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

class TestSessionTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    private Module $pos;

    private Module $finance;

    private Application $risiiv;

    private Application $cash;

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
    }

    public function test_guest_cannot_access_test_sessions(): void
    {
        $this->get('/test-sessions')->assertRedirect('/login');
        $this->post('/test-sessions', [])->assertRedirect('/login');
    }

    public function test_test_session_validation_and_cross_module_application_guard(): void
    {
        // Missing application_id required for iOS / Android
        $this->actingAs($this->user)
            ->post('/test-sessions', [
                'module_id' => $this->pos->id,
                'application_id' => '',
                'name' => 'iOS Without App',
                'testing_date' => '2026-12-20',
                'platform' => 'ios',
                'environment' => 'pre_production',
            ])
            ->assertSessionHasErrors(['application_id']);

        $this->actingAs($this->user)
            ->post('/test-sessions', [
                'module_id' => '',
                'application_id' => '',
                'name' => '',
                'testing_date' => '',
                'platform' => 'windows',
                'environment' => 'staging',
                'start_time' => '14:00',
                'end_time' => '10:00',
            ])
            ->assertSessionHasErrors([
                'module_id',
                'name',
                'testing_date',
                'platform',
                'environment',
                'end_time',
            ]);

        // Mismatch on Android: POS module + Cash (belongs to Finance)
        $this->actingAs($this->user)
            ->post('/test-sessions', [
                'module_id' => $this->pos->id,
                'application_id' => $this->cash->id,
                'name' => 'Invalid Pair',
                'testing_date' => '2026-12-20',
                'platform' => 'android',
                'environment' => 'pre_production',
            ])
            ->assertSessionHasErrors(['application_id']);

        $this->actingAs($this->user)
            ->post('/test-sessions', [
                'module_id' => $this->pos->id,
                'application_id' => $this->risiiv->id,
                'name' => 'Regression POS',
                'testing_date' => '2026-12-20',
                'platform' => 'android',
                'environment' => 'pre_production',
                'app_version' => '1.2.5',
                'build_number' => '125',
            ])
            ->assertSessionHas('success');

        // Website forces application_id to null even if sent
        $this->actingAs($this->user)
            ->post('/test-sessions', [
                'module_id' => $this->finance->id,
                'application_id' => $this->cash->id,
                'name' => 'Cash Reconciliation',
                'testing_date' => '2027-01-05',
                'platform' => 'website',
                'environment' => 'production',
            ])
            ->assertSessionHas('success');

        $this->assertDatabaseHas('test_sessions', ['session_code' => 'SES-2026-0001', 'application_id' => $this->risiiv->id]);
        $this->assertDatabaseHas('test_sessions', ['session_code' => 'SES-2027-0001', 'application_id' => null]);
    }

    public function test_search_filter_update_detail_and_delete_guard(): void
    {
        $this->actingAs($this->user)->post('/test-sessions', [
            'module_id' => $this->pos->id,
            'application_id' => $this->risiiv->id,
            'name' => 'Risiiv Android Check',
            'testing_date' => '2026-12-18',
            'platform' => 'android',
            'environment' => 'production',
            'app_version' => '2.0.1',
        ]);

        $this->actingAs($this->user)->post('/test-sessions', [
            'module_id' => $this->finance->id,
            'application_id' => $this->cash->id,
            'name' => 'Cash Web Pre-Prod',
            'testing_date' => '2026-12-10',
            'platform' => 'website',
            'environment' => 'pre_production',
        ]);

        $this->actingAs($this->user)
            ->get("/test-sessions?module_id={$this->pos->id}&platform=android")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('TestSessions/Index')
                ->has('sessions.data', 1)
                ->where('sessions.data.0.name', 'Risiiv Android Check')
            );

        $webSession = TestSession::where('name', 'Cash Web Pre-Prod')->firstOrFail();
        $androidSession = TestSession::where('name', 'Risiiv Android Check')->firstOrFail();

        $this->actingAs($this->user)
            ->get("/test-sessions/{$webSession->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('TestSessions/Show')
                ->where('session.module.name', 'Finance & Accounting')
                ->where('session.platform', 'website')
                ->where('session.application', null)
            );

        $this->actingAs($this->user)
            ->get("/test-sessions/{$androidSession->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('TestSessions/Show')
                ->where('session.module.name', 'POS')
                ->where('session.application.name', 'Risiiv')
            );

        // Application cannot be deleted while active Android/iOS test sessions exist
        $this->actingAs($this->user)
            ->delete("/applications/{$this->risiiv->id}")
            ->assertSessionHas('error');

        $this->actingAs($this->user)
            ->delete("/test-sessions/{$webSession->id}")
            ->assertRedirect('/test-sessions')
            ->assertSessionHas('success');
        $this->assertSoftDeleted('test_sessions', ['id' => $webSession->id]);
    }

    private function createAndroidSession(): TestSession
    {
        return TestSession::create([
            'module_id' => $this->pos->id,
            'application_id' => $this->risiiv->id,
            'session_code' => 'SES-2026-0001',
            'name' => 'Regression',
            'testing_date' => '2026-12-20',
            'platform' => 'android',
            'environment' => 'production',
            'app_version' => '1.0',
        ]);
    }

    /**
     * @param  array<string, mixed>  $overrides
     */
    private function createBug(TestSession $session, array $overrides = []): BugReport
    {
        return BugReport::create(array_merge([
            'bug_code' => 'A-POSAPKFE26120001',
            'reporter_initial' => 'A',
            'module_id' => $session->module_id,
            'application_id' => $session->application_id,
            'test_session_id' => $session->id,
            'discovered_date' => '2026-12-20',
            'platform' => 'android',
            'environment' => 'production',
            'app_version' => '1.0',
            'title' => 'Bug',
            'description' => 'D',
            'expected_result' => 'E',
            'actual_result' => 'A',
            'suspected_area' => 'frontend',
            'severity' => 'low',
            'priority' => 'low',
            'status' => 'open',
        ], $overrides));
    }

    public function test_changing_session_context_updates_its_bugs_but_keeps_overridden_context(): void
    {
        $session = $this->createAndroidSession();
        $inherited = $this->createBug($session);
        $overridden = $this->createBug($session, [
            'bug_code' => 'A-POSAPPFE26120001',
            'platform' => 'ios',
            'app_version' => '9.9',
            'is_context_overridden' => true,
        ]);

        $this->actingAs($this->user)
            ->put("/test-sessions/{$session->id}", [
                'module_id' => $this->finance->id,
                'name' => 'Regression',
                'testing_date' => '2026-12-20',
                'platform' => 'website',
                'environment' => 'pre_production',
                'app_version' => '2.0',
            ])
            ->assertSessionHas('success', 'Test session berhasil diperbarui dan 2 bug terkait disesuaikan.');

        $this->assertDatabaseHas('bug_reports', [
            'id' => $inherited->id,
            'bug_code' => 'A-FAWEBFE26120001',
            'module_id' => $this->finance->id,
            'application_id' => null,
            'platform' => 'website',
            'environment' => 'pre_production',
            'app_version' => '2.0',
        ]);
        $this->assertDatabaseHas('bug_reports', [
            'id' => $overridden->id,
            'bug_code' => 'A-FAAPPFE26120001',
            'module_id' => $this->finance->id,
            'application_id' => null,
            'platform' => 'ios',
            'environment' => 'production',
            'app_version' => '9.9',
        ]);
    }

    public function test_changing_only_session_version_keeps_bug_code(): void
    {
        $session = $this->createAndroidSession();
        $bug = $this->createBug($session, ['bug_code' => 'BUG-LAMA-1']);

        $this->actingAs($this->user)
            ->put("/test-sessions/{$session->id}", [
                'module_id' => $this->pos->id,
                'application_id' => $this->risiiv->id,
                'name' => 'Regression',
                'testing_date' => '2026-12-20',
                'platform' => 'android',
                'environment' => 'production',
                'app_version' => '1.1',
            ])
            ->assertSessionHas('success');

        $this->assertDatabaseHas('bug_reports', ['id' => $bug->id, 'bug_code' => 'BUG-LAMA-1', 'app_version' => '1.1']);
    }

    public function test_moving_application_moves_its_sessions_and_bugs_which_stay_editable(): void
    {
        $session = $this->createAndroidSession();
        $bug = $this->createBug($session);

        $this->actingAs($this->user)
            ->put("/applications/{$this->risiiv->id}", [
                'module_id' => $this->finance->id,
                'code' => 'RS-01',
                'name' => 'Risiiv',
            ])
            ->assertSessionHas('success', 'Aplikasi berhasil diperbarui dan 1 bug terkait disesuaikan.');

        $this->assertDatabaseHas('test_sessions', ['id' => $session->id, 'module_id' => $this->finance->id]);
        $this->assertDatabaseHas('bug_reports', [
            'id' => $bug->id,
            'module_id' => $this->finance->id,
            'application_id' => $this->risiiv->id,
            'bug_code' => 'A-FAAPKFE26120001',
        ]);

        $this->put("/bug-reports/{$bug->id}", array_merge($bug->fresh()->toArray(), ['title' => 'Judul baru', 'steps' => []]))
            ->assertSessionHasNoErrors();
        $this->assertDatabaseHas('bug_reports', ['id' => $bug->id, 'title' => 'Judul baru', 'bug_code' => 'A-FAAPKFE26120001']);
    }
}
