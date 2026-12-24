<?php

namespace Tests\Feature;

use App\Services\Exporters\EvidenceImageResolver;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class EvidenceImageResolverTest extends TestCase
{
    public function test_jpeg_output_puts_transparent_pixels_on_white(): void
    {
        Storage::fake('local');
        $image = imagecreatetruecolor(4, 4);
        imagesavealpha($image, true);
        imagefill($image, 0, 0, imagecolorallocatealpha($image, 0, 0, 0, 127));
        ob_start();
        imagewebp($image);
        Storage::disk('local')->put('evidences/transparent.webp', ob_get_clean());
        $resolver = app(EvidenceImageResolver::class);

        $resolved = $resolver->resolve('evidences/transparent.webp', asJpeg: true);

        $this->assertSame(IMAGETYPE_JPEG, getimagesize($resolved['path'])[2]);
        $this->assertGreaterThanOrEqual(0xF0F0F0, imagecolorat(imagecreatefromjpeg($resolved['path']), 1, 1));
        $resolver->cleanup();
    }
}
