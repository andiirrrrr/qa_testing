<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $name = config('qa.admin_name', 'QA Tester');
        $email = config('qa.admin_email', 'admin@qa-local.test');
        $password = config('qa.admin_password');

        if (empty($password)) {
            $this->command?->warn('QA_ADMIN_PASSWORD belum diisi di .env — akun awal tidak dibuat.');
            return;
        }

        User::updateOrCreate(
            ['email' => $email],
            [
                'name' => $name,
                'password' => Hash::make($password),
                'email_verified_at' => now(),
                'preferences' => config('qa.defaults'),
            ],
        );
    }
}
