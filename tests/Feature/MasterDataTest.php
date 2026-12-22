<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\Module;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MasterDataTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->user = User::factory()->create();
    }

    public function test_guest_cannot_access_modules_or_applications(): void
    {
        $this->get('/modules')->assertRedirect('/login');
        $this->get('/applications')->assertRedirect('/login');
        $this->post('/modules', [])->assertRedirect('/login');
        $this->post('/applications', [])->assertRedirect('/login');
    }

    public function test_module_crud_uniqueness_and_detail_page(): void
    {
        $this->actingAs($this->user)
            ->post('/modules', ['name' => ''])
            ->assertSessionHasErrors(['name']);

        $this->actingAs($this->user)
            ->post('/modules', [
                'code' => 'pos',
                'name' => 'POS',
                'description' => 'Point of Sales',
            ])
            ->assertSessionHas('success');

        $this->actingAs($this->user)
            ->post('/modules', [
                'code' => 'fa',
                'name' => 'Finance & Accounting',
                'description' => 'Keuangan dan akuntansi',
            ])
            ->assertSessionHas('success');

        // Duplicate module code rejected
        $this->actingAs($this->user)
            ->post('/modules', ['code' => 'POS', 'name' => 'POS Backup'])
            ->assertSessionHasErrors(['code']);

        // Duplicate module name rejected
        $this->actingAs($this->user)
            ->post('/modules', ['name' => 'POS'])
            ->assertSessionHasErrors(['name']);

        $pos = Module::where('name', 'POS')->firstOrFail();
        $this->assertSame('POS', $pos->code);

        $this->actingAs($this->user)
            ->get('/modules?search=POS')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Modules/Index')
                ->has('modules.data', 1)
                ->where('modules.data.0.id', $pos->id)
            );

        $this->actingAs($this->user)
            ->get("/modules/{$pos->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Modules/Show')
                ->where('module.name', 'POS')
            );
    }

    public function test_application_belongs_to_module_filter_and_delete_guard(): void
    {
        $pos = Module::create(['name' => 'POS']);
        $finance = Module::create(['name' => 'Finance & Accounting']);

        // Validation errors including missing module_id
        $this->actingAs($this->user)
            ->post('/applications', [
                'module_id' => '',
                'code' => 'invalid code!',
                'name' => '',
                'website_url' => 'not-a-url',
            ])
            ->assertSessionHasErrors(['module_id', 'code', 'name', 'website_url']);

        // Create Risiiv under POS and Cash under Finance
        $this->actingAs($this->user)
            ->post('/applications', [
                'module_id' => $pos->id,
                'code' => 'rs-01',
                'name' => 'Risiiv',
                'description' => 'Aplikasi kasir POS',
            ])
            ->assertSessionHas('success');

        $this->actingAs($this->user)
            ->post('/applications', [
                'module_id' => $finance->id,
                'code' => 'csh-01',
                'name' => 'Cash',
                'website_url' => 'https://cash.example.com',
            ])
            ->assertSessionHas('success');

        $risiiv = Application::where('code', 'RS-01')->firstOrFail();

        // Filter applications by module
        $this->actingAs($this->user)
            ->get("/applications?module_id={$pos->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Applications/Index')
                ->has('applications.data', 1)
                ->where('applications.data.0.name', 'Risiiv')
                ->where('applications.data.0.module.name', 'POS')
            );

        // Deleting POS is blocked while Risiiv exists
        $this->actingAs($this->user)
            ->delete("/modules/{$pos->id}")
            ->assertSessionHas('error');
        $this->assertNotSoftDeleted('modules', ['id' => $pos->id]);

        // Dashboard reflects real counts
        $this->actingAs($this->user)
            ->get('/')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('summary.counts.modules', 2)
                ->where('summary.counts.applications', 2)
            );

        // Delete Risiiv then delete POS succeeds
        $this->actingAs($this->user)
            ->delete("/applications/{$risiiv->id}")
            ->assertRedirect('/applications')
            ->assertSessionHas('success');
        $this->assertSoftDeleted('applications', ['id' => $risiiv->id]);

        $this->actingAs($this->user)
            ->delete("/modules/{$pos->id}")
            ->assertRedirect('/modules')
            ->assertSessionHas('success');
        $this->assertSoftDeleted('modules', ['id' => $pos->id]);
    }
}
