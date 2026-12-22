# QA Documentation & Bug Report Generator

Aplikasi web pribadi berbasis **Laravel 13 + Inertia.js v3 + React 19 + TypeScript + Tailwind CSS v4** untuk mencatat hasil manual QA testing sistem ERP (web & mobile) dan mengekspor laporan profesional ke **PDF**, **DOCX**, dan **XLSX**.

## Fitur Utama
- **Autentikasi & Settings**: login/logout berbasis session Laravel + CSRF, edit profil, ganti kata sandi, pengaturan batas ukuran upload, kualitas WebP, dimensi maks gambar, default header/footer laporan, dan monitoring kapasitas penyimpanan private.
- **Dashboard**: ringkasan jumlah Applications, Modules, Test Sessions, Bug Reports, Generated Reports, distribusi severity/status/aplikasi, serta daftar bug dan laporan terbaru.
- **Applications & Modules**: CRUD lengkap, detail aplikasi dengan daftar modul, validasi relasi unik per aplikasi, search, filter, dan guard hapus.
- **Test Sessions**: kode otomatis `SES-YYYY-XXXX`, platform (`Website`/`Android`/`iOS`), environment (`Production`/`Pre-production`), versi/build, rentang waktu, filter tanggal, dan daftar bug terkait.
- **Bug Reports**: kode otomatis unik `BUG-YYYY-XXXX` (`lockForUpdate()`), pewarisan konteks Test Session dengan opsi override terbatas, langkah reproduksi drag-and-drop, analisis awal QA opsional, **Severity & Priority terpisah**, status pribadi, info perangkat/browser, duplicate, search, filter, dan sorting.
- **Evidence / Screenshot Management**: multi-upload antrean per file (aman dari batas `max_file_uploads`), validasi magic bytes (`finfo`), optimasi cerdas **WebP** tanpa crop/upscale (via Intervention Image + GD), konversi AVIF → WebP, drag-and-drop urutan, penomoran otomatis (`Gambar 01`, dst.), preview lightbox, edit judul/caption, ganti gambar, dan penyimpanan aman di `storage/app/private/`.
- **Report Builder & Preview**: 12 filter gabungan, mode `All Matching` / `Selected Bugs`, tipe `Summary` / `Individual`, format `PDF` / `DOCX` / `XLSX`, toggle konten, layout options, drag-and-drop urutan modul, dan preview sesuai format.
- **Document Export**:
  - **PDF**: `mpdf/mpdf` v8.3 (pagination dinamis, header/footer, nomor halaman, gambar+caption tidak terpotong).
  - **DOCX**: `phpoffice/phpword` v1.4 (dokumen Word asli yang dapat diedit + gambar tertanam).
  - **XLSX**: `maatwebsite/excel` v4.0 (`Summary`, `Bug Reports`, `Evidence` dengan gambar tertanam, `Testing Information`, + sheet per modul tersanitasi ≤31 karakter).
- **Report History**: penyimpanan **snapshot permanen** file laporan & konfigurasi (`RPT-YYYY-XXXX`) — kebal terhadap edit atau penghapusan bug asli — lengkap dengan download ulang, filter, dan muat ulang konfigurasi ke Builder.

## Menjalankan Secara Lokal (Laragon / Windows)
1. Pastikan MySQL berjalan dan database `qa_testing` tersedia (sesuaikan kredensial di `.env`).
2. Jalankan migrasi & seeder (hanya saat instalasi awal):
   ```powershell
   php artisan migrate
   php artisan db:seed
   ```
3. Jalankan server lokal dari root `d:\PROJECT\qa_testing`:
   - **Terminal 1**: `php artisan serve` (buka `http://127.0.0.1:8000`)
   - **Terminal 2 (development)**: `npm.cmd run dev`
   - **Build produksi**: `npm.cmd run build`

## Pengujian & Verifikasi
```powershell
npm.cmd run typecheck
npm.cmd run build
php artisan test
```

## Backup Data Penting
Untuk mengamankan seluruh dokumentasi QA Anda secara utuh, backup **dua lokasi** berikut secara berkala:
1. Database MySQL **`qa_testing`** (export SQL via phpMyAdmin atau `mysqldump`).
2. Folder **`storage/app/private/`** (berisi file screenshot evidence di `evidences/` dan snapshot laporan di `reports/`).

> **Catatan keamanan**: Jangan pernah menjalankan `storage:link` ke folder `storage/app/private/`. Seluruh file evidence dan snapshot hanya dapat diakses setelah autentikasi melalui controller Laravel.
