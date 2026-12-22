<?php

use App\Http\Controllers\ApplicationController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BugEvidenceController;
use App\Http\Controllers\BugReportController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\ModuleController;
use App\Http\Controllers\ReportBuilderController;
use App\Http\Controllers\ReportHistoryController;
use App\Http\Controllers\SettingsController;
use App\Http\Controllers\TestSessionController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::middleware('guest')->group(function (): void {
    Route::get('/login', [AuthController::class, 'showLogin'])->name('login');
    Route::post('/login', [AuthController::class, 'login'])
        ->middleware('throttle:10,1')
        ->name('login.store');
});

Route::middleware('auth')->group(function (): void {
    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');

    Route::get('/', [DashboardController::class, 'index'])->name('dashboard');

    Route::get('/applications', [ApplicationController::class, 'index'])->name('applications.index');
    Route::post('/applications', [ApplicationController::class, 'store'])->name('applications.store');
    Route::get('/applications/{application}', [ApplicationController::class, 'show'])->name('applications.show');
    Route::put('/applications/{application}', [ApplicationController::class, 'update'])->name('applications.update');
    Route::delete('/applications/{application}', [ApplicationController::class, 'destroy'])->name('applications.destroy');

    Route::get('/modules', [ModuleController::class, 'index'])->name('modules.index');
    Route::post('/modules', [ModuleController::class, 'store'])->name('modules.store');
    Route::get('/modules/{module}', [ModuleController::class, 'show'])->name('modules.show');
    Route::put('/modules/{module}', [ModuleController::class, 'update'])->name('modules.update');
    Route::delete('/modules/{module}', [ModuleController::class, 'destroy'])->name('modules.destroy');

    Route::get('/test-sessions', [TestSessionController::class, 'index'])->name('test-sessions.index');
    Route::post('/test-sessions', [TestSessionController::class, 'store'])->name('test-sessions.store');
    Route::get('/test-sessions/{testSession}', [TestSessionController::class, 'show'])->name('test-sessions.show');
    Route::put('/test-sessions/{testSession}', [TestSessionController::class, 'update'])->name('test-sessions.update');
    Route::delete('/test-sessions/{testSession}', [TestSessionController::class, 'destroy'])->name('test-sessions.destroy');

    Route::get('/bug-reports', [BugReportController::class, 'index'])->name('bug-reports.index');
    Route::get('/bug-reports/create', [BugReportController::class, 'create'])->name('bug-reports.create');
    Route::post('/bug-reports', [BugReportController::class, 'store'])->name('bug-reports.store');
    Route::get('/bug-reports/{bugReport}', [BugReportController::class, 'show'])->name('bug-reports.show');
    Route::get('/bug-reports/{bugReport}/edit', [BugReportController::class, 'edit'])->name('bug-reports.edit');
    Route::put('/bug-reports/{bugReport}', [BugReportController::class, 'update'])->name('bug-reports.update');
    Route::post('/bug-reports/{bugReport}/duplicate', [BugReportController::class, 'duplicate'])->name('bug-reports.duplicate');
    Route::delete('/bug-reports/{bugReport}', [BugReportController::class, 'destroy'])->name('bug-reports.destroy');

    // Evidence / Screenshot Management (private storage, auth-protected)
    Route::post('/bug-reports/{bugReport}/evidences', [BugEvidenceController::class, 'store'])->name('evidences.store');
    Route::put('/bug-reports/{bugReport}/evidences/reorder', [BugEvidenceController::class, 'reorder'])->name('evidences.reorder');
    Route::get('/evidences/{evidence}/file', [BugEvidenceController::class, 'file'])->name('evidences.file');
    Route::put('/evidences/{evidence}', [BugEvidenceController::class, 'update'])->name('evidences.update');
    Route::post('/evidences/{evidence}/replace', [BugEvidenceController::class, 'replace'])->name('evidences.replace');
    Route::delete('/evidences/{evidence}', [BugEvidenceController::class, 'destroy'])->name('evidences.destroy');

    Route::get('/report-builder', [ReportBuilderController::class, 'index'])->name('report-builder.index');
    Route::post('/report-builder/match', [ReportBuilderController::class, 'matchBugs'])->name('report-builder.match');
    Route::post('/report-builder/preview', [ReportBuilderController::class, 'preview'])->name('report-builder.preview');
    Route::post('/report-builder/export', [ReportBuilderController::class, 'export'])->name('report-builder.export');

    Route::get('/report-history', [ReportHistoryController::class, 'index'])->name('report-history.index');
    Route::get('/report-history/{qaReport}', [ReportHistoryController::class, 'show'])->name('report-history.show');
    Route::get('/report-history/{qaReport}/download', [ReportHistoryController::class, 'download'])->name('report-history.download');
    Route::delete('/report-history/{qaReport}', [ReportHistoryController::class, 'destroy'])->name('report-history.destroy');

    Route::get('/settings', [SettingsController::class, 'index'])->name('settings.index');
    Route::put('/settings/profile', [SettingsController::class, 'updateProfile'])->name('settings.profile');
    Route::put('/settings/password', [SettingsController::class, 'updatePassword'])->name('settings.password');
    Route::put('/settings/preferences', [SettingsController::class, 'updatePreferences'])->name('settings.preferences');
    Route::put('/settings/bug-code-format', [SettingsController::class, 'updateBugCodeFormat'])->name('settings.bug-code-format');
});
