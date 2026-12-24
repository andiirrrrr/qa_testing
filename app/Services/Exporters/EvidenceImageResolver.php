<?php

namespace App\Services\Exporters;

use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Intervention\Image\Drivers\Gd\Driver;
use Intervention\Image\Encoders\JpegEncoder;
use Intervention\Image\Encoders\PngEncoder;
use Intervention\Image\ImageManager;
use Throwable;

class EvidenceImageResolver
{
    private const JPEG_QUALITY = 90;

    /** @var array<int, string> */
    private array $tempFiles = [];

    private ImageManager $manager;

    public function __construct()
    {
        $this->manager = new ImageManager(new Driver);
    }

    /**
     * Resolve a private storage image path into an absolute local path safe for
     * the target exporter. Converts WebP/AVIF to a temporary PNG for DOCX/XLSX.
     * With $asJpeg (PDF), everything that is not already a JPEG becomes one: mPDF
     * is very slow with transparent PNGs and produces much larger files.
     *
     * @return array{path: string, width: int, height: int}|null
     */
    public function resolve(?string $relativePath, bool $forceCompatibleFormat = true, bool $asJpeg = false): ?array
    {
        if (! $relativePath) {
            return null;
        }

        $disk = Storage::disk('local');
        if (! $disk->exists($relativePath)) {
            return null;
        }

        $absolutePath = $disk->path($relativePath);
        if (! is_file($absolutePath)) {
            return null;
        }

        $info = @getimagesize($absolutePath);
        $width = $info ? (int) $info[0] : 0;
        $height = $info ? (int) $info[1] : 0;
        $extension = strtolower(pathinfo($absolutePath, PATHINFO_EXTENSION));

        // JPG and PNG are universally supported natively by mPDF, PHPWord, and PhpSpreadsheet
        $nativeExtensions = $asJpeg ? ['jpg', 'jpeg'] : ['jpg', 'jpeg', 'png'];
        if (! $forceCompatibleFormat || in_array($extension, $nativeExtensions, true)) {
            return [
                'path' => $absolutePath,
                'width' => $width,
                'height' => $height,
            ];
        }

        // Convert WebP / AVIF / other formats to a clean temporary file
        try {
            $tempDir = storage_path('app/private/temp/exports');
            if (! is_dir($tempDir)) {
                mkdir($tempDir, 0755, true);
            }

            $tempPath = $tempDir.DIRECTORY_SEPARATOR.'img_'.Str::uuid()->toString().($asJpeg ? '.jpg' : '.png');
            $image = $this->manager->decodePath($absolutePath);
            $image->orient();
            $width = $image->width();
            $height = $image->height();

            // JPEG has no transparency, so put transparent pixels on white
            $encoded = $asJpeg
                ? $image->fillTransparentAreas('ffffff')->encode(new JpegEncoder(quality: self::JPEG_QUALITY))
                : $image->encode(new PngEncoder);
            file_put_contents($tempPath, $encoded->toString());

            $this->tempFiles[] = $tempPath;

            return [
                'path' => $tempPath,
                'width' => $width,
                'height' => $height,
            ];
        } catch (Throwable $e) {
            report($e);

            return null;
        }
    }

    /**
     * Calculate proportional display dimensions that fit strictly within maxWidth x maxHeight
     * without ever cropping or upscaling.
     *
     * @return array{width: float, height: float}
     */
    public static function fitDimensions(
        int $origWidth,
        int $origHeight,
        float $maxWidth,
        float $maxHeight,
    ): array {
        if ($origWidth <= 0 || $origHeight <= 0) {
            return ['width' => $maxWidth, 'height' => round($maxWidth * 0.6, 2)];
        }

        $ratio = min($maxWidth / $origWidth, $maxHeight / $origHeight, 1.0);
        // Never upscale tiny images; if smaller than max, keep readable scaled width
        $scale = min($maxWidth / $origWidth, $maxHeight / $origHeight);

        $chosen = $origWidth > $maxWidth || $origHeight > $maxHeight ? $ratio : min($scale, 1.0);

        return [
            'width' => round($origWidth * $chosen, 2),
            'height' => round($origHeight * $chosen, 2),
        ];
    }

    /**
     * Clean up all temporary converted image files created during this export.
     */
    public function cleanup(): void
    {
        foreach ($this->tempFiles as $path) {
            if (is_file($path)) {
                @unlink($path);
            }
        }
        $this->tempFiles = [];
    }
}
