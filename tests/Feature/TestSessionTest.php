<?php

namespace Tests\Feature;

use App\Models\Application;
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
}
