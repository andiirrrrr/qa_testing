@php
    $meta = $payload['meta'];
    $options = $payload['options'];
    $summary = $payload['summary'];
    $sessions = $payload['testing_sessions'];
    $modulesGrouped = $payload['modules_grouped'];

    $severityLabels = ['critical' => 'Critical', 'high' => 'High', 'medium' => 'Medium', 'low' => 'Low'];
    $priorityLabels = ['high' => 'High', 'medium' => 'Medium', 'low' => 'Low'];
    $statusLabels = [
        'open' => 'Open',
        'in_progress' => 'In Progress',
        'fixed' => 'Fixed',
        'retest' => 'Retest',
        'closed' => 'Closed',
    ];
    $platformLabels = ['website' => 'Website', 'android' => 'Android', 'ios' => 'iOS'];
    $envLabels = ['production' => 'Production', 'pre_production' => 'Pre-production'];
    $areaLabels = [
        'frontend' => 'Frontend',
        'backend' => 'Backend',
        'database' => 'Database',
        'api_integration' => 'API / Integration',
        'infrastructure' => 'Infrastructure / Server',
        'unknown' => 'Unknown',
    ];

    $severityColors = [
        'critical' => 'background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;',
        'high' => 'background:#fff7ed;color:#c2410c;border:1px solid #fed7aa;',
        'medium' => 'background:#fffbeb;color:#b45309;border:1px solid #fde68a;',
        'low' => 'background:#f8fafc;color:#475569;border:1px solid #cbd5e1;',
    ];

    $isLandscape = $options['orientation'] === 'landscape';
    $twoPerRow = $options['evidence_layout'] === 'two_per_row';

    // Proportional max bounds (mm) — never crops or upscales via fitDimensions()
    $maxPairW = $isLandscape ? 122 : 78;
    $maxPairH = $isLandscape ? 74 : 66;
    $maxTripleW = $isLandscape ? 82 : 52;
    $maxTripleH = $isLandscape ? 74 : 74;
    $maxSingleW = $twoPerRow ? ($isLandscape ? 195 : 140) : ($isLandscape ? 245 : 168);
    $maxSingleH = $twoPerRow ? ($isLandscape ? 94 : 74) : ($isLandscape ? 125 : 140);
    $maxRemainderW = $isLandscape ? 156 : 84;
    $maxRemainderH = $isLandscape ? 58 : 39;

    $dateMinFormatted = !empty($meta['date_min']) ? \Carbon\Carbon::parse($meta['date_min'])->format('d M Y') : null;
    $dateMaxFormatted = !empty($meta['date_max']) ? \Carbon\Carbon::parse($meta['date_max'])->format('d M Y') : null;
    if ($dateMinFormatted && $dateMaxFormatted) {
        $periodText = $dateMinFormatted === $dateMaxFormatted
            ? $dateMinFormatted
            : "{$dateMinFormatted} s/d {$dateMaxFormatted}";
    } else {
        $periodText = $dateMinFormatted ?: ($dateMaxFormatted ?: '-');
    }

    $hasCoverContent = $options['include_summary'] || ($options['include_testing_info'] && count($sessions) > 0);
@endphp
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <title>{{ $meta['report_title'] }}</title>
    <style>
        body {
            font-family: dejavusans, sans-serif;
            font-size: 9pt;
            color: #0f172a;
            line-height: 1.4;
        }
        h1 { font-size: 18pt; margin: 0 0 4pt 0; color: #0f172a; }
        h2 { font-size: 12pt; margin: 12pt 0 6pt 0; padding-bottom: 3pt; border-bottom: 1.5pt solid #1e293b; color: #0f172a; page-break-after: avoid; }
        h3 { font-size: 10.2pt; margin: 0 0 3pt 0; color: #0f172a; }
        p { margin: 0 0 3.5pt 0; }
        .muted { color: #64748b; font-size: 7.8pt; }
        .mono { font-family: dejavusansmono, monospace; font-size: 7.6pt; }
        .title-block {
            border-bottom: 2pt solid #0f172a;
            padding-bottom: 9pt;
            margin-bottom: 11pt;
        }
        .kpi-table { width: 100%; border-collapse: separate; border-spacing: 6pt 0; margin: 6pt -6pt 10pt -6pt; }
        .kpi-cell {
            width: 25%;
            border: 0.75pt solid #cbd5e1;
            background: #f8fafc;
            padding: 8pt 10pt;
            vertical-align: top;
        }
        .kpi-label { font-size: 7.5pt; color: #64748b; text-transform: uppercase; letter-spacing: 0.4pt; }
        .kpi-value { font-size: 16pt; font-weight: bold; color: #0f172a; margin-top: 2pt; }
        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin: 5pt 0 9pt 0;
            font-size: 7.8pt;
        }
        table.data-table th {
            background: #f1f5f9;
            border: 0.5pt solid #cbd5e1;
            padding: 4.5pt 5.5pt;
            text-align: left;
            font-weight: bold;
            color: #334155;
        }
        table.data-table td {
            border: 0.5pt solid #cbd5e1;
            padding: 4pt 5.5pt;
            vertical-align: top;
        }
        .badge-row {
            margin-bottom: 4pt;
            line-height: 1.5;
        }
        .badge {
            display: inline-block;
            padding: 1.5pt 5.5pt;
            font-size: 7.1pt;
            font-weight: bold;
            border-radius: 3pt;
        }
        .bug-header-box {
            background: #f8fafc;
            border: 0.75pt solid #cbd5e1;
            border-left: 3pt solid #0f172a;
            padding: 6pt 8pt;
            margin-bottom: 5pt;
            page-break-inside: avoid;
            page-break-after: avoid;
        }
        .bug-meta-table { width: 100%; border-collapse: collapse; margin-top: 3pt; font-size: 7.5pt; color: #475569; }
        .bug-meta-table td { padding: 1.2pt 6pt 1.2pt 0; vertical-align: top; }
        .result-table { width: 100%; border-collapse: separate; border-spacing: 5pt 0; margin: 3pt -5pt 5pt -5pt; page-break-inside: avoid; }
        .result-expected {
            width: 50%;
            border: 0.75pt solid #a7f3d0;
            background: #ecfdf5;
            padding: 5pt 7pt;
            vertical-align: top;
            font-size: 7.9pt;
        }
        .result-actual {
            width: 50%;
            border: 0.75pt solid #fecaca;
            background: #fef2f2;
            padding: 5pt 7pt;
            vertical-align: top;
            font-size: 7.9pt;
        }
        .section-block { margin-bottom: 4.5pt; page-break-inside: avoid; }
        .section-label { font-size: 7.4pt; font-weight: bold; color: #334155; text-transform: uppercase; letter-spacing: 0.3pt; margin-bottom: 2pt; }
        .steps-list { margin: 1.5pt 0 0 15pt; padding: 0; font-size: 8pt; }
        .steps-list li { margin-bottom: 1.5pt; }
        .analysis-box {
            border: 0.6pt solid #cbd5e1;
            background: #f8fafc;
            padding: 5pt 7pt;
            margin-bottom: 5pt;
            font-size: 7.9pt;
            page-break-inside: avoid;
        }
        /* Critical pagination rule: keep image + title + caption together! */
        .evidence-grid-table {
            width: 100%;
            border-collapse: separate;
            border-spacing: 5pt 0;
            margin: 0 -5pt 3pt -5pt;
            page-break-inside: avoid;
        }
        .evidence-img-cell {
            border: 0.6pt solid #cbd5e1;
            border-bottom: none;
            background: #f8fafc;
            padding: 4pt;
            text-align: center;
            vertical-align: middle;
        }
        .evidence-cap-cell {
            border: 0.6pt solid #cbd5e1;
            border-top: 0.5pt solid #e2e8f0;
            background: #ffffff;
            padding: 4pt 5pt;
            vertical-align: top;
            font-size: 7.5pt;
            color: #334155;
            line-height: 1.35;
        }
        .evidence-single-table {
            width: 100%;
            border-collapse: collapse;
            margin: 0 0 4pt 0;
            page-break-inside: avoid;
        }
        .evidence-single-img {
            border: 0.6pt solid #cbd5e1;
            border-bottom: none;
            background: #f8fafc;
            padding: 5pt;
            text-align: center;
            vertical-align: middle;
        }
        .evidence-single-cap {
            border: 0.6pt solid #cbd5e1;
            border-top: 0.5pt solid #e2e8f0;
            background: #ffffff;
            padding: 4pt 6pt;
            font-size: 7.6pt;
            color: #334155;
            line-height: 1.35;
        }
        .evidence-title { font-weight: bold; color: #0f172a; }
        .bug-wrapper { margin-bottom: 8pt; page-break-inside: avoid; }
    </style>
</head>
<body>
    <!-- Title Block -->
    <div class="title-block">
        <h1>{{ $meta['report_title'] }}</h1>
        @if (!empty($meta['report_description']))
            <p style="font-size:9pt;color:#475569;">{{ $meta['report_description'] }}</p>
        @endif
        <p class="muted" style="margin-top:4pt;">
            Aplikasi: <strong>{{ implode(', ', $meta['applications']) ?: '-' }}</strong>
            &nbsp;|&nbsp; Tipe: {{ $meta['report_type'] === 'summary' ? 'Summary Report' : 'Individual Bug Report' }}
            &nbsp;|&nbsp; Periode: {{ $periodText }}
            &nbsp;|&nbsp; Dibuat: {{ \Carbon\Carbon::parse($meta['generated_at'])->format('d M Y H:i') }}
        </p>
    </div>

    <!-- Summary -->
    @if ($options['include_summary'])
        <h2 style="margin-top:0;">Ringkasan Hasil Pengujian</h2>
        <table class="kpi-table">
            <tr>
                <td class="kpi-cell">
                    <div class="kpi-label">Total Bug</div>
                    <div class="kpi-value">{{ $summary['total_bugs'] }}</div>
                </td>
                <td class="kpi-cell">
                    <div class="kpi-label">Modul</div>
                    <div class="kpi-value">{{ $summary['total_modules'] }}</div>
                </td>
                <td class="kpi-cell">
                    <div class="kpi-label">Test Sessions</div>
                    <div class="kpi-value">{{ $summary['total_sessions'] }}</div>
                </td>
                <td class="kpi-cell">
                    <div class="kpi-label">Evidence</div>
                    <div class="kpi-value">{{ $summary['total_evidences'] }}</div>
                </td>
            </tr>
        </table>

        <table style="width:100%;border-collapse:separate;border-spacing:6pt 0;margin:0 -6pt;">
            <tr>
                <td style="width:50%;vertical-align:top;">
                    <table class="data-table" style="margin:0;">
                        <thead>
                            <tr><th>Severity</th><th style="width:60pt;text-align:right;">Jumlah</th></tr>
                        </thead>
                        <tbody>
                            @foreach (['critical', 'high', 'medium', 'low'] as $sev)
                                <tr>
                                    <td>{{ $severityLabels[$sev] }}</td>
                                    <td style="text-align:right;">{{ $summary['by_severity'][$sev] ?? 0 }}</td>
                                </tr>
                            @endforeach
                        </tbody>
                    </table>
                </td>
                <td style="width:50%;vertical-align:top;">
                    <table class="data-table" style="margin:0;">
                        <thead>
                            <tr><th>Priority</th><th style="width:60pt;text-align:right;">Jumlah</th></tr>
                        </thead>
                        <tbody>
                            @foreach (['high', 'medium', 'low'] as $pri)
                                <tr>
                                    <td>{{ $priorityLabels[$pri] }}</td>
                                    <td style="text-align:right;">{{ $summary['by_priority'][$pri] ?? 0 }}</td>
                                </tr>
                            @endforeach
                        </tbody>
                    </table>
                </td>
            </tr>
        </table>
    @endif

    <!-- Testing Information -->
    @if ($options['include_testing_info'] && count($sessions) > 0)
        <h2>Informasi Testing</h2>
        <table class="data-table">
            <thead>
                <tr>
                    <th style="width:26%;">Session</th>
                    <th style="width:18%;">Aplikasi</th>
                    <th style="width:9%;">Platform</th>
                    <th style="width:12%;">Environment</th>
                    <th style="width:14.5%;">Versi / Build</th>
                    <th style="width:12.5%;">Tanggal</th>
                    <th style="width:8%;text-align:center;">Waktu</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($sessions as $s)
                    <tr>
                        <td><span class="mono">{{ $s->session_code }}</span> — {{ $s->name }}</td>
                        <td>
                            <strong>{{ $s->application?->name ?? ($s->platform === 'website' ? 'Website' : '-') }}</strong>
                            @if ($s->module)
                                <br><span class="muted">{{ $s->module->name }}</span>
                            @endif
                        </td>
                        <td>{{ $platformLabels[$s->platform] ?? $s->platform }}</td>
                        <td>{{ $envLabels[$s->environment] ?? $s->environment }}</td>
                        <td class="mono" style="font-size:7.3pt;white-space:nowrap;">
                            {{ implode(' · ', array_filter([$s->app_version, $s->build_number, $s->release_version, $s->build_version])) ?: '-' }}
                        </td>
                        <td style="white-space:nowrap;">{{ $s->testing_date?->format('d M Y') ?? '-' }}</td>
                        <td style="white-space:nowrap;text-align:center;">
                            @if ($s->start_time || $s->end_time)
                                {{ substr((string) $s->start_time, 0, 5) }}–{{ substr((string) $s->end_time, 0, 5) }}
                            @else
                                -
                            @endif
                        </td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif

    @if ($hasCoverContent && count($modulesGrouped) > 0)
        <pagebreak />
    @endif

    <!-- Modules & Bugs -->
    @foreach ($modulesGrouped as $groupIdx => $group)
        @if ($groupIdx > 0 && $options['page_break_per_module'])
            <pagebreak />
        @endif

        <h2>Modul: {{ $group['module_name'] }} <span class="muted">({{ $group['bug_count'] }} bug)</span></h2>

        @if ($meta['report_type'] === 'summary')
            <table class="data-table">
                <thead>
                    <tr>
                        <th style="width:76pt;">Bug ID</th>
                        <th>Judul Bug</th>
                        <th style="width:55pt;">Platform</th>
                        <th style="width:55pt;">Severity</th>
                        <th style="width:50pt;">Priority</th>
                        <th style="width:55pt;">Status</th>
                        <th style="width:62pt;">Tanggal</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach ($group['bugs'] as $bug)
                        <tr>
                            <td class="mono" style="white-space:nowrap;">{{ $bug->bug_code }}</td>
                            <td>{{ $bug->title }}</td>
                            <td>{{ $platformLabels[$bug->platform] ?? $bug->platform }}</td>
                            <td>{{ $severityLabels[$bug->severity] ?? $bug->severity }}</td>
                            <td>{{ $priorityLabels[$bug->priority] ?? $bug->priority }}</td>
                            <td>{{ $statusLabels[$bug->status] ?? $bug->status }}</td>
                            <td style="white-space:nowrap;">{{ $bug->discovered_date?->format('d M Y') ?? '-' }}</td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        @endif

        @if ($meta['report_type'] === 'individual' || $options['include_evidence'])
            @foreach ($group['bugs'] as $bugIdx => $bug)
                @if ($bugIdx > 0 && $options['page_break_per_bug'])
                    <pagebreak />
                @endif

                <div class="bug-wrapper">
                    <div style="page-break-inside:avoid;">
                        <div class="bug-header-box">
                            <div class="badge-row">
                                <span class="badge" style="background:#0f172a;color:#ffffff;">{{ $bug->bug_code }}</span>&nbsp;&nbsp;<span class="badge" style="{{ $severityColors[$bug->severity] ?? '' }}">Severity: {{ $severityLabels[$bug->severity] ?? $bug->severity }}</span>&nbsp;&nbsp;<span class="badge" style="background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;">Priority: {{ $priorityLabels[$bug->priority] ?? $bug->priority }}</span>&nbsp;&nbsp;<span class="badge" style="background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;">{{ $statusLabels[$bug->status] ?? $bug->status }}</span>
                            </div>
                            <h3>{{ $bug->title }}</h3>
                            <table class="bug-meta-table">
                                <tr>
                                    <td><strong>Aplikasi:</strong> {{ $bug->application?->name ?? ($bug->platform === 'website' ? 'Website' : '-') }}</td>
                                    <td><strong>Modul:</strong> {{ $bug->module?->name ?? '-' }}</td>
                                    <td><strong>Session:</strong> <span class="mono">{{ $bug->testSession?->session_code ?? '-' }}</span></td>
                                    <td><strong>Tanggal:</strong> {{ $bug->discovered_date?->format('d M Y') ?? '-' }}</td>
                                </tr>
                                <tr>
                                    <td><strong>Platform:</strong> {{ $platformLabels[$bug->platform] ?? $bug->platform }}</td>
                                    <td><strong>Env:</strong> {{ $envLabels[$bug->environment] ?? $bug->environment }}</td>
                                    <td colspan="2">
                                        <strong>Versi / Build:</strong>
                                        <span class="mono">{{ implode(' · ', array_filter([$bug->app_version, $bug->build_number, $bug->release_version, $bug->build_version])) ?: '-' }}</span>
                                    </td>
                                </tr>
                            </table>
                        </div>

                        @if ($options['include_bug_details'])
                            <div class="section-block">
                                <div class="section-label">Deskripsi</div>
                                <p style="font-size:8.2pt;">{!! nl2br(e($bug->description)) !!}</p>
                            </div>
                        @endif
                    </div>

                    @if ($options['include_bug_details'])
                        @if (!empty($bug->preconditions))
                            <div class="section-block">
                                <div class="section-label">Preconditions</div>
                                <p style="font-size:8.2pt;">{!! nl2br(e($bug->preconditions)) !!}</p>
                            </div>
                        @endif

                        <table class="result-table">
                            <tr>
                                <td class="result-expected">
                                    <div class="section-label" style="color:#065f46;">Expected Result</div>
                                    <p style="margin:0;">{!! nl2br(e($bug->expected_result)) !!}</p>
                                </td>
                                <td class="result-actual">
                                    <div class="section-label" style="color:#991b1b;">Actual Result</div>
                                    <p style="margin:0;">{!! nl2br(e($bug->actual_result)) !!}</p>
                                </td>
                            </tr>
                        </table>
                    @endif

                    @if ($options['include_reproduction_steps'] && $bug->steps->isNotEmpty())
                        <div class="section-block">
                            <div class="section-label">Langkah Reproduksi</div>
                            <ol class="steps-list">
                                @foreach ($bug->steps as $step)
                                    <li>{{ $step->instruction }}</li>
                                @endforeach
                            </ol>
                        </div>
                    @endif

                    @if ($options['include_initial_analysis'] && ($bug->suspected_area || $bug->suspected_cause))
                        <div class="analysis-box">
                            <div class="section-label">Analisis Awal QA (Dugaan, bukan root cause terkonfirmasi)</div>
                            <p style="margin:0;">
                                <strong>Area:</strong> {{ $bug->suspected_area ? ($areaLabels[$bug->suspected_area] ?? $bug->suspected_area) : '-' }}
                                @if ($bug->suspected_cause)
                                    <br><strong>Dugaan Penyebab:</strong> {!! nl2br(e($bug->suspected_cause)) !!}
                                @endif
                            </p>
                        </div>
                    @endif

                    @if ($options['include_device_info'] && ($bug->device_name || $bug->os_name || $bug->browser_name))
                        <div class="section-block muted">
                            <strong>Perangkat &amp; Browser:</strong>
                            {{ implode(' · ', array_filter([
                                $bug->device_name,
                                trim(implode(' ', array_filter([$bug->os_name, $bug->os_version]))),
                                trim(implode(' ', array_filter([$bug->browser_name, $bug->browser_version]))),
                            ])) }}
                        </div>
                    @endif

                    @if ($options['include_evidence'] && $bug->evidences->isNotEmpty())
                        @php
                            $evList = $bug->evidences->values();
                            $evCount = $evList->count();
                            $allWideLandscape = $evCount === 3 && $evList->every(function ($ev) use ($resolvedImages) {
                                $res = $resolvedImages[$ev->id] ?? null;
                                return $res && $res['height'] > 0 && ($res['width'] / $res['height']) >= 1.25;
                            });
                            $bugTextLen = mb_strlen((string) $bug->description) + mb_strlen((string) $bug->expected_result) + mb_strlen((string) $bug->actual_result);
                            $isLongBug = $bugTextLen > 650 || $bug->steps->count() >= 4;
                            $useThreeCol = $twoPerRow && $evCount === 3 && (!$allWideLandscape || $isLongBug);
                        @endphp
                        <div style="margin-top:4pt;">
                            <div class="section-label" style="page-break-after:avoid;">Evidence / Screenshots ({{ $evCount }})</div>

                            @if (!$twoPerRow || $evCount === 1)
                                @foreach ($evList as $ev)
                                    @php
                                        $resolved = $resolvedImages[$ev->id] ?? null;
                                        $dims = $resolved
                                            ? \App\Services\Exporters\EvidenceImageResolver::fitDimensions($resolved['width'], $resolved['height'], $maxSingleW, $maxSingleH)
                                            : null;
                                    @endphp
                                    <table class="evidence-single-table">
                                        @if ($resolved)
                                            <tr>
                                                <td class="evidence-single-img">
                                                    <img src="{{ $resolved['path'] }}" style="width:{{ $dims['width'] }}mm;height:{{ $dims['height'] }}mm;" alt="{{ $ev->title }}" />
                                                </td>
                                            </tr>
                                        @endif
                                        <tr>
                                            <td class="evidence-single-cap">
                                                <span class="evidence-title">{{ $ev->image_number }} — {{ $ev->title }}</span>
                                                @if ($ev->caption)
                                                    <br>{{ $ev->caption }}
                                                @endif
                                            </td>
                                        </tr>
                                    </table>
                                @endforeach
                            @elseif ($useThreeCol)
                                @php
                                    $tripleItems = [];
                                    $tripleMaxH = 0;
                                    foreach ($evList as $ev) {
                                        $resolved = $resolvedImages[$ev->id] ?? null;
                                        $dims = $resolved
                                            ? \App\Services\Exporters\EvidenceImageResolver::fitDimensions($resolved['width'], $resolved['height'], $maxTripleW, $maxTripleH)
                                            : null;
                                        if ($dims && $dims['height'] > $tripleMaxH) {
                                            $tripleMaxH = $dims['height'];
                                        }
                                        $tripleItems[] = ['ev' => $ev, 'resolved' => $resolved, 'dims' => $dims];
                                    }
                                @endphp
                                <table class="evidence-grid-table">
                                    <tr>
                                        @foreach ($tripleItems as $item)
                                            <td class="evidence-img-cell" style="width:33.33%;@if ($tripleMaxH > 0)height:{{ round($tripleMaxH + 3, 1) }}mm;@endif">
                                                @if ($item['resolved'])
                                                    <img src="{{ $item['resolved']['path'] }}" style="width:{{ $item['dims']['width'] }}mm;height:{{ $item['dims']['height'] }}mm;" alt="{{ $item['ev']->title }}" />
                                                @endif
                                            </td>
                                        @endforeach
                                    </tr>
                                    <tr>
                                        @foreach ($tripleItems as $item)
                                            <td class="evidence-cap-cell" style="width:33.33%;">
                                                <span class="evidence-title">{{ $item['ev']->image_number }} — {{ $item['ev']->title }}</span>
                                                @if ($item['ev']->caption)
                                                    <br>{{ $item['ev']->caption }}
                                                @endif
                                            </td>
                                        @endforeach
                                    </tr>
                                </table>
                            @else
                                @foreach ($evList->chunk(2) as $pair)
                                    @if ($pair->count() === 1)
                                        @php
                                            $ev = $pair->first();
                                            $resolved = $resolvedImages[$ev->id] ?? null;
                                            $dims = $resolved
                                                ? \App\Services\Exporters\EvidenceImageResolver::fitDimensions($resolved['width'], $resolved['height'], $maxRemainderW, $maxRemainderH)
                                                : null;
                                        @endphp
                                        <table class="evidence-single-table" style="margin-bottom:5pt;">
                                            @if ($resolved)
                                                <tr>
                                                    <td class="evidence-single-img">
                                                        <img src="{{ $resolved['path'] }}" style="width:{{ $dims['width'] }}mm;height:{{ $dims['height'] }}mm;" alt="{{ $ev->title }}" />
                                                    </td>
                                                </tr>
                                            @endif
                                            <tr>
                                                <td class="evidence-single-cap">
                                                    <span class="evidence-title">{{ $ev->image_number }} — {{ $ev->title }}</span>
                                                    @if ($ev->caption)
                                                        <br>{{ $ev->caption }}
                                                    @endif
                                                </td>
                                            </tr>
                                        </table>
                                    @else
                                        @php
                                            $pairItems = [];
                                            $pairMaxH = 0;
                                            foreach ($pair as $ev) {
                                                $resolved = $resolvedImages[$ev->id] ?? null;
                                                $dims = $resolved
                                                    ? \App\Services\Exporters\EvidenceImageResolver::fitDimensions($resolved['width'], $resolved['height'], $maxPairW, $maxPairH)
                                                    : null;
                                                if ($dims && $dims['height'] > $pairMaxH) {
                                                    $pairMaxH = $dims['height'];
                                                }
                                                $pairItems[] = ['ev' => $ev, 'resolved' => $resolved, 'dims' => $dims];
                                            }
                                        @endphp
                                        <table class="evidence-grid-table">
                                            <tr>
                                                @foreach ($pairItems as $item)
                                                    <td class="evidence-img-cell" style="width:50%;@if ($pairMaxH > 0)height:{{ round($pairMaxH + 3, 1) }}mm;@endif">
                                                        @if ($item['resolved'])
                                                            <img src="{{ $item['resolved']['path'] }}" style="width:{{ $item['dims']['width'] }}mm;height:{{ $item['dims']['height'] }}mm;" alt="{{ $item['ev']->title }}" />
                                                        @endif
                                                    </td>
                                                @endforeach
                                            </tr>
                                            <tr>
                                                @foreach ($pairItems as $item)
                                                    <td class="evidence-cap-cell" style="width:50%;">
                                                        <span class="evidence-title">{{ $item['ev']->image_number }} — {{ $item['ev']->title }}</span>
                                                        @if ($item['ev']->caption)
                                                            <br>{{ $item['ev']->caption }}
                                                        @endif
                                                    </td>
                                                @endforeach
                                            </tr>
                                        </table>
                                    @endif
                                @endforeach
                            @endif
                        </div>
                    @endif
                </div>
            @endforeach
        @endif
    @endforeach
</body>
</html>
