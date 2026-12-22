<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class SequenceService
{
    /**
     * Generate a race-condition-safe formatted code like SES-2026-0001, BUG-2026-0001, RPT-2026-0001.
     */
    public function nextCode(string $prefix, ?int $year = null, int $padding = 4): string
    {
        $prefix = strtoupper(trim($prefix));
        $year ??= (int) now()->year;
        $nextNumber = $this->nextNumber($prefix, $year);

        return sprintf('%s-%d-%0'.$padding.'d', $prefix, $year, $nextNumber);
    }

    /**
     * Increment and return the next race-condition-safe integer sequence number.
     */
    public function nextNumber(string $prefix, int $year): int
    {
        $prefix = strtoupper(trim($prefix));

        return DB::transaction(function () use ($prefix, $year): int {
            $row = DB::table('id_sequences')
                ->where('prefix', $prefix)
                ->where('year', $year)
                ->lockForUpdate()
                ->first();

            if ($row === null) {
                DB::table('id_sequences')->insert([
                    'prefix' => $prefix,
                    'year' => $year,
                    'last_number' => 1,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);

                return 1;
            }

            $next = ((int) $row->last_number) + 1;

            DB::table('id_sequences')
                ->where('id', $row->id)
                ->update([
                    'last_number' => $next,
                    'updated_at' => now(),
                ]);

            return $next;
        });
    }

    /**
     * Synchronize the stored sequence counter for a prefix and year.
     */
    public function setLastNumber(string $prefix, int $year, int $lastNumber): void
    {
        $prefix = strtoupper(trim($prefix));
        $lastNumber = max(0, $lastNumber);

        $row = DB::table('id_sequences')
            ->where('prefix', $prefix)
            ->where('year', $year)
            ->lockForUpdate()
            ->first();

        if ($row === null) {
            DB::table('id_sequences')->insert([
                'prefix' => $prefix,
                'year' => $year,
                'last_number' => $lastNumber,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return;
        }

        DB::table('id_sequences')
            ->where('id', $row->id)
            ->update([
                'last_number' => $lastNumber,
                'updated_at' => now(),
            ]);
    }
}
