import { Head, Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { AppShell } from '@/layouts/AppShell';
import { BugReportForm } from '@/features/bug-reports/BugReportForm';
import type {
    ApplicationOption,
    BugCodeFormat,
    BugReportItem,
    ModuleOption,
    TestSessionOption,
} from '@/types';

interface BugReportEditProps {
    bugReport: BugReportItem;
    modules: ModuleOption[];
    applications: ApplicationOption[];
    testSessions: TestSessionOption[];
    defaultBugCodeFormat: BugCodeFormat;
}

export default function BugReportEdit({
    bugReport,
    modules,
    applications,
    testSessions,
    defaultBugCodeFormat,
}: BugReportEditProps) {
    return (
        <AppShell title={`Edit ${bugReport.bug_code}`}>
            <Head title={`Edit ${bugReport.bug_code}`} />

            <div className="space-y-5">
                <Link
                    href={`/bug-reports/${bugReport.id}`}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-slate-900"
                >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Kembali ke Detail {bugReport.bug_code}</span>
                </Link>

                <BugReportForm
                    bugReport={bugReport}
                    modules={modules}
                    applications={applications}
                    testSessions={testSessions}
                    defaultBugCodeFormat={defaultBugCodeFormat}
                    cancelHref={`/bug-reports/${bugReport.id}`}
                />
            </div>
        </AppShell>
    );
}
