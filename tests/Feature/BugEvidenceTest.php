<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\BugEvidence;
use App\Models\BugReport;
use App\Models\Module;
use App\Models\TestSession;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class BugEvidenceTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    private BugReport $bug;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');

        $this->user = User::factory()->create([
            'preferences' => config('qa.defaults'),
        ]);

        $module = Module::create(['name' => 'Inventory']);
        $app = Application::create(['module_id' => $module->id, 'code' => 'ERP-01', 'name' => 'ERP Utama']);
        $session = TestSession::create([
            'module_id' => $module->id,
            'application_id' => $app->id,
            'session_code' => 'SES-2026-0001',
            'name' => 'Test Session',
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
            'title' => 'Error Save Inventory',
            'description' => 'Desc',
            'expected_result' => 'Expected',
            'actual_result' => 'Actual',
            'severity' => 'high',
            'priority' => 'high',
            'status' => 'open',
        ]);
    }

    private function createTestImage(int $width, int $height, string $format = 'png'): UploadedFile
    {
        $im = imagecreatetruecolor($width, $height);
        $bg = imagecolorallocate($im, 245, 247, 250);
        imagefill($im, 0, 0, $bg);
        $accent = imagecolorallocate($im, 29, 78, 216);
        imagefilledrectangle($im, 20, 20, min($width - 20, 220), min($height - 20, 90), $accent);
        $textColor = imagecolorallocate($im, 15, 23, 42);
        imagestring($im, 3, 25, 110, 'ERP Stock Adjustment Error 500', $textColor);

        $tmp = tempnam(sys_get_temp_dir(), 'qa_ev_').'.'.$format;
        match ($format) {
            'jpg' => imagejpeg($im, $tmp, 95),
            'webp' => imagewebp($im, $tmp, 90),
            'avif' => imageavif($im, $tmp, 75),
            default => imagepng($im, $tmp, 0),
        };
        unset($im);

        $mime = $format === 'jpg' ? 'image/jpeg' : 'image/'.$format;

        return new UploadedFile($tmp, "screenshot.{$format}", $mime, null, true);
    }

    public function test_guest_cannot_upload_or_view_private_evidence(): void
    {
        $this->postJson("/bug-reports/{$this->bug->id}/evidences", [])->assertUnauthorized();

        $file = $this->createTestImage(800, 600, 'png');
        $res = $this->actingAs($this->user)
            ->postJson("/bug-reports/{$this->bug->id}/evidences", ['image' => $file])
            ->assertCreated();

        $id = $res->json('evidence.id');

        $this->app['auth']->forgetGuards();
        $this->get("/evidences/{$id}/file")->assertRedirect('/login');
    }

    public function test_rejects_disguised_non_image_file(): void
    {
        $fake = UploadedFile::fake()->createWithContent('evil.png', '<?php echo "not an image"; ?>');

        $this->actingAs($this->user)
            ->postJson("/bug-reports/{$this->bug->id}/evidences", ['image' => $fake])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['image']);

        $this->assertDatabaseCount('bug_evidences', 0);
    }

    public function test_uploads_optimizes_preserves_aspect_ratio_and_hides_internal_path(): void
    {
        // Large 2400x1200 uncompressed PNG -> should resize down to 1920x960 (exact 2:1 ratio) and store as WebP
        $png = $this->createTestImage(2400, 1200, 'png');
        $res = $this->actingAs($this->user)
            ->postJson("/bug-reports/{$this->bug->id}/evidences", [
                'image' => $png,
                'title' => 'Halaman Inventory',
                'caption' => 'Tampilan sebelum Save ditekan.',
            ])
            ->assertCreated()
            ->assertJsonPath('evidence.image_number', 'Gambar 01')
            ->assertJsonPath('evidence.title', 'Halaman Inventory')
            ->assertJsonPath('evidence.stored_format', 'webp')
            ->assertJsonPath('evidence.width', 1920)
            ->assertJsonPath('evidence.height', 960)
            ->assertJsonPath('evidence.optimization_status', 'completed')
            ->assertJsonMissingPath('evidence.file_path')
            ->assertJsonMissingPath('evidence.stored_file_name');

        $ev1 = BugEvidence::findOrFail($res->json('evidence.id'));
        $this->assertLessThan($ev1->original_size, $ev1->compressed_size);
        Storage::disk('local')->assertExists($ev1->file_path);

        // Streamed file returns image/webp with nosniff & private cache header
        $stream = $this->actingAs($this->user)->get("/evidences/{$ev1->id}/file");
        $stream->assertOk()
            ->assertHeader('Content-Type', 'image/webp')
            ->assertHeader('X-Content-Type-Options', 'nosniff');

        // Upload AVIF (should be accepted & converted to WebP for broad export compatibility)
        if (function_exists('imageavif')) {
            $avif = $this->createTestImage(800, 600, 'avif');
            $this->actingAs($this->user)
                ->postJson("/bug-reports/{$this->bug->id}/evidences", ['image' => $avif])
                ->assertCreated()
                ->assertJsonPath('evidence.image_number', 'Gambar 02')
                ->assertJsonPath('evidence.original_format', 'avif')
                ->assertJsonPath('evidence.stored_format', 'webp')
                ->assertJsonPath('evidence.width', 800)
                ->assertJsonPath('evidence.height', 600);
        }

        // Upload JPG (must NOT upscale small 640x480 image!)
        $jpg = $this->createTestImage(640, 480, 'jpg');
        $this->actingAs($this->user)
            ->postJson("/bug-reports/{$this->bug->id}/evidences", ['image' => $jpg])
            ->assertCreated()
            ->assertJsonPath('evidence.width', 640)
            ->assertJsonPath('evidence.height', 480);
    }

    public function test_update_replace_reorder_and_delete_cleanup(): void
    {
        $id1 = $this->actingAs($this->user)
            ->postJson("/bug-reports/{$this->bug->id}/evidences", ['image' => $this->createTestImage(800, 500, 'png')])
            ->json('evidence.id');
        $id2 = $this->actingAs($this->user)
            ->postJson("/bug-reports/{$this->bug->id}/evidences", ['image' => $this->createTestImage(800, 500, 'jpg')])
            ->json('evidence.id');
        $id3 = $this->actingAs($this->user)
            ->postJson("/bug-reports/{$this->bug->id}/evidences", ['image' => $this->createTestImage(800, 500, 'webp')])
            ->json('evidence.id');

        // Update metadata
        $this->actingAs($this->user)
            ->putJson("/evidences/{$id1}", [
                'title' => 'Error Message Updated',
                'caption' => 'Pesan error HTTP 500.',
            ])
            ->assertOk()
            ->assertJsonPath('evidence.title', 'Error Message Updated')
            ->assertJsonPath('evidence.caption', 'Pesan error HTTP 500.');

        // Replace image cleans up old file and preserves title/caption/order
        $oldPath = BugEvidence::findOrFail($id1)->file_path;
        $this->actingAs($this->user)
            ->postJson("/evidences/{$id1}/replace", ['image' => $this->createTestImage(1000, 600, 'png')])
            ->assertOk()
            ->assertJsonPath('evidence.title', 'Error Message Updated')
            ->assertJsonPath('evidence.width', 1000)
            ->assertJsonPath('evidence.sort_order', 1);

        $newPath = BugEvidence::findOrFail($id1)->file_path;
        Storage::disk('local')->assertMissing($oldPath);
        Storage::disk('local')->assertExists($newPath);

        // Reorder: [id3, id1, id2] -> automatic numbering updates
        $this->actingAs($this->user)
            ->putJson("/bug-reports/{$this->bug->id}/evidences/reorder", [
                'ordered_ids' => [$id3, $id1, $id2],
            ])
            ->assertOk()
            ->assertJsonPath('evidences.0.id', $id3)
            ->assertJsonPath('evidences.0.image_number', 'Gambar 01')
            ->assertJsonPath('evidences.1.id', $id1)
            ->assertJsonPath('evidences.1.image_number', 'Gambar 02')
            ->assertJsonPath('evidences.2.id', $id2)
            ->assertJsonPath('evidences.2.image_number', 'Gambar 03');

        // Delete id1 -> deletes file & re-sequences remaining [id3 => 1, id2 => 2]
        $this->actingAs($this->user)
            ->deleteJson("/evidences/{$id1}")
            ->assertOk()
            ->assertJsonCount(2, 'evidences')
            ->assertJsonPath('evidences.0.id', $id3)
            ->assertJsonPath('evidences.0.image_number', 'Gambar 01')
            ->assertJsonPath('evidences.1.id', $id2)
            ->assertJsonPath('evidences.1.image_number', 'Gambar 02');

        Storage::disk('local')->assertMissing($newPath);
    }

    public function test_user_can_update_upload_and_optimization_preferences(): void
    {
        $this->actingAs($this->user)
            ->from('/settings')
            ->put('/settings/preferences', [
                'default_report_header' => 'QA Internal ERP',
                'default_report_footer' => 'Private Document',
                'max_upload_size_mb' => 15,
                'webp_quality' => 92,
                'max_image_dimension' => 2560,
            ])
            ->assertRedirect('/settings')
            ->assertSessionHas('success');

        $prefs = $this->user->fresh()->preferences;
        $this->assertSame(15, $prefs['max_upload_size_mb']);
        $this->assertSame(92, $prefs['webp_quality']);
        $this->assertSame(2560, $prefs['max_image_dimension']);
    }

    public function test_evidence_of_deleted_bug_returns_404_and_is_left_untouched(): void
    {
        $evidenceId = $this->actingAs($this->user)
            ->postJson("/bug-reports/{$this->bug->id}/evidences", ['image' => $this->createTestImage(400, 300)])
            ->assertCreated()
            ->json('evidence.id');
        $evidence = BugEvidence::findOrFail($evidenceId);
        $this->get("/evidences/{$evidenceId}/file")->assertOk();

        $this->bug->delete();

        $this->get("/evidences/{$evidenceId}/file")->assertNotFound();
        $this->putJson("/evidences/{$evidenceId}", ['title' => 'Baru'])->assertNotFound();
        $this->postJson("/evidences/{$evidenceId}/replace", ['image' => $this->createTestImage(200, 200)])->assertNotFound();
        $this->deleteJson("/evidences/{$evidenceId}")->assertNotFound();
        $this->assertDatabaseHas('bug_evidences', ['id' => $evidenceId, 'title' => $evidence->title, 'file_path' => $evidence->file_path]);
        Storage::disk('local')->assertExists($evidence->file_path);
    }
}
