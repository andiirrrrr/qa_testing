<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AuthAndInertiaTest extends TestCase
{
    use RefreshDatabase;

    private function createTester(): User
    {
        return User::factory()->create([
            'name' => 'QA Tester',
            'email' => 'tester@qa-local.test',
            'password' => Hash::make('SecretPass123!'),
            'preferences' => config('qa.defaults'),
        ]);
    }

    public function test_guest_is_redirected_to_login_and_can_render_login_page(): void
    {
        $this->get('/')->assertRedirect('/login');
        $this->get('/settings')->assertRedirect('/login');
        $this->get('/bug-reports')->assertRedirect('/login');

        $this->get('/login')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Auth/Login')
                ->where('databaseConnected', true)
                ->where('auth.user', null)
            );
    }

    public function test_login_validates_credentials_and_rejects_wrong_password(): void
    {
        $this->createTester();

        $this->from('/login')
            ->post('/login', [])
            ->assertRedirect('/login')
            ->assertSessionHasErrors(['email', 'password']);

        $this->from('/login')
            ->post('/login', [
                'email' => 'tester@qa-local.test',
                'password' => 'WrongPassword!',
            ])
            ->assertRedirect('/login')
            ->assertSessionHasErrors(['email']);

        $this->assertGuest();
    }

    public function test_user_can_login_view_dashboard_and_logout(): void
    {
        $user = $this->createTester();

        $this->post('/login', [
            'email' => $user->email,
            'password' => 'SecretPass123!',
        ])->assertRedirect('/');

        $this->assertAuthenticatedAs($user);

        $this->get('/')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard')
                ->where('auth.user.email', $user->email)
                ->where('summary.counts.applications', 0)
                ->where('summary.counts.bug_reports', 0)
            );

        $this->post('/logout')->assertRedirect('/login');
        $this->assertGuest();
    }

    public function test_user_can_view_settings_and_update_profile_and_password(): void
    {
        $user = $this->createTester();

        $this->actingAs($user)
            ->get('/settings')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Settings')
                ->where('systemInfo.database_connected', true)
            );

        $this->actingAs($user)
            ->from('/settings')
            ->put('/settings/profile', [
                'name' => 'Lead QA Tester',
                'email' => 'lead@qa-local.test',
            ])
            ->assertRedirect('/settings')
            ->assertSessionHas('success');

        $this->assertSame('Lead QA Tester', $user->fresh()->name);

        $this->actingAs($user)
            ->from('/settings')
            ->put('/settings/password', [
                'current_password' => 'IncorrectPassword!',
                'password' => 'NewSecretPass99!',
                'password_confirmation' => 'NewSecretPass99!',
            ])
            ->assertRedirect('/settings')
            ->assertSessionHasErrors(['current_password']);

        $this->actingAs($user)
            ->from('/settings')
            ->put('/settings/password', [
                'current_password' => 'SecretPass123!',
                'password' => 'NewSecretPass99!',
                'password_confirmation' => 'NewSecretPass99!',
            ])
            ->assertRedirect('/settings')
            ->assertSessionHas('success');

        $this->assertTrue(Hash::check('NewSecretPass99!', $user->fresh()->password));
    }

    public function test_all_primary_sidebar_routes_render_via_inertia(): void
    {
        $user = $this->createTester();

        foreach ([
            '/',
            '/applications',
            '/modules',
            '/test-sessions',
            '/bug-reports',
            '/report-builder',
            '/report-history',
            '/settings',
        ] as $route) {
            $this->actingAs($user)
                ->get($route)
                ->assertOk();
        }
    }
}
