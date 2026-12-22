<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Intervention\Image\Drivers\Gd\Driver;
use Intervention\Image\Encoders\WebpEncoder;
use Intervention\Image\ImageManager;
use InvalidArgumentException;
use RuntimeException;
use Throwable;

class ImageOptimizationService
{
    private const ALLOWED_MIMES = [
        'image/jpeg' => 'jpg',
        'image/jpg' => 'jpg',
        'image/pjpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/avif' => 'avif',
    ];

    private ImageManager $manager;

    public function __construct()
    {
        $this->manager = new ImageManager(new Driver());
    }

    /**
     * Validate actual binary image contents, optimize to WebP when beneficial,
     * and return binary data plus accurate metadata.
     *
     * @return array{
     *     binary: string,
     *     original_file_name: string,
     *     original_format: string,
     *     stored_format: string,
     *     mime_type: string,
     *     original_size: int,
     *     compressed_size: int,
     *     width: int,
     *     height: int,
     *     optimization_status: string
     * }
     */
    public function processUpload(
        UploadedFile $file,
        int $webpQuality = 88,
        int $maxDimension = 1920,
    ): array {
        $realPath = $file->getRealPath();
        if ($realPath === false || ! is_file($realPath)) {
            throw new InvalidArgumentException('File gambar tidak valid atau gagal dibaca.');
        }

        $detectedMime = $this->detectMimeType($realPath);
        if (! isset(self::ALLOWED_MIMES[$detectedMime])) {
            throw new InvalidArgumentException(
                'Format file tidak didukung. Gunakan JPG, JPEG, PNG, WebP, atau AVIF yang valid.'
            );
        }

        $originalFormat = self::ALLOWED_MIMES[$detectedMime];
        $originalSize = (int) filesize($realPath);
        $originalName = $file->getClientOriginalName() ?: ('evidence.'.$originalFormat);

        try {
            $image = $this->manager->decodePath($realPath);
        } catch (Throwable) {
            throw new InvalidArgumentException(
                'File rusak atau bukan gambar yang valid.'
            );
        }

        // Preserve upright orientation without cropping or upscaling
        $image->orient();

        $origWidth = $image->width();
        $origHeight = $image->height();

        if ($origWidth <= 0 || $origHeight <= 0) {
            throw new InvalidArgumentException('Dimensi gambar tidak valid.');
        }

        $wasResized = false;
        if ($origWidth > $maxDimension || $origHeight > $maxDimension) {
            $image->scaleDown(width: $maxDimension, height: $maxDimension);
            $wasResized = true;
        }

        $finalWidth = $image->width();
        $finalHeight = $image->height();

        // Try encoding to WebP with readable screenshot quality
        $encodedWebp = $image->encode(new WebpEncoder(quality: $webpQuality, strip: true));
        $webpBinary = $encodedWebp->toString();
        $webpSize = strlen($webpBinary);

        // Keep original bytes if already optimal (no resize, not AVIF, and WebP is not smaller)
        $shouldKeepOriginal = ! $wasResized
            && $originalFormat !== 'avif'
            && $webpSize >= $originalSize;

        if ($shouldKeepOriginal) {
            $rawBinary = file_get_contents($realPath);
            if ($rawBinary === false) {
                throw new RuntimeException('Gagal membaca konten asli gambar.');
            }

            return [
                'binary' => $rawBinary,
                'original_file_name' => mb_substr($originalName, 0, 255),
                'original_format' => $originalFormat,
                'stored_format' => $originalFormat,
                'mime_type' => $originalFormat === 'jpg' ? 'image/jpeg' : 'image/'.$originalFormat,
                'original_size' => $originalSize,
                'compressed_size' => $originalSize,
                'width' => $origWidth,
                'height' => $origHeight,
                'optimization_status' => 'skipped',
            ];
        }

        return [
            'binary' => $webpBinary,
            'original_file_name' => mb_substr($originalName, 0, 255),
            'original_format' => $originalFormat,
            'stored_format' => 'webp',
            'mime_type' => 'image/webp',
            'original_size' => $originalSize,
            'compressed_size' => $webpSize,
            'width' => $finalWidth,
            'height' => $finalHeight,
            'optimization_status' => 'completed',
        ];
    }

    /**
     * Detect actual MIME type from file contents (magic bytes), never trusting extension alone.
     */
    private function detectMimeType(string $path): string
    {
        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = strtolower((string) $finfo->file($path));

        return trim($mime);
    }
}
