<?php

namespace App\Services;

use App\Models\Application;
use App\Models\BugReport;
use App\Models\TestSession;
use App\Models\User;

class BugContextSyncService
{
    private const INHERITED_ATTRIBUTES = [
        'platform',
        'environment',
        'app_version',
        'build_number',
        'release_version',
        'build_version',
    ];

    public function __construct(
        private readonly BugCodeService $bugCodeService,
    ) {}

    /**
     * Align active bug reports with their test session. Module and application always
     * follow the session; the remaining context only when the bug does not override it.
     * Must run inside a database transaction.
     *
     * @return int Number of bug reports changed
     */
    public function syncFromSession(TestSession $session, ?User $user): int
    {
        $updatedCount = 0;

        foreach ($session->bugReports()->reorder('id')->lockForUpdate()->get() as $bug) {
            $bug->fill($session->only(['module_id', 'application_id']));

            if (! $bug->is_context_overridden) {
                $bug->fill($session->only(self::INHERITED_ATTRIBUTES));
            }

            if (! $bug->isDirty()) {
                continue;
            }

            if ($bug->isDirty(['module_id', 'platform']) && ! $this->codeMatches($bug, $user)) {
                $bug->bug_code = $this->bugCodeService->nextCode(
                    $user,
                    $bug->reporter_initial,
                    $bug->module_id,
                    $bug->platform,
                    $bug->suspected_area,
                    $bug->discovered_date,
                );
            }

            $bug->save();
            $updatedCount++;
        }

        return $updatedCount;
    }

    /**
     * Move an application's test sessions, and their bug reports, to the application's module.
     * Must run inside a database transaction.
     *
     * @return int Number of bug reports changed
     */
    public function syncFromApplication(Application $application, ?User $user): int
    {
        $updatedCount = 0;

        foreach ($application->testSessions()->reorder('id')->lockForUpdate()->get() as $session) {
            $session->update(['module_id' => $application->module_id]);
            $updatedCount += $this->syncFromSession($session, $user);
        }

        return $updatedCount;
    }

    private function codeMatches(BugReport $bug, ?User $user): bool
    {
        return $this->bugCodeService->matchesSignature(
            $bug->bug_code,
            $user,
            $bug->reporter_initial,
            $bug->module_id,
            $bug->platform,
            $bug->suspected_area,
            $bug->discovered_date,
        );
    }
}
