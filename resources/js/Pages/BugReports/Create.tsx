import { Head, Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { AppShell } from '@/layouts/AppShell';
import { BugReportForm } from '@/features/bug-reports/BugReportForm';
import type {
    ApplicationOption,
    BugCodeFormat,
    ModuleOption,
    TestSessionOption,
} from '@/types';

interface BugReportCreateProps {
    modules: ModuleOption[];
    applications: ApplicationOption[];
    testSessions: TestSessionOption[];
    defaultModuleId: number | null;
    defaultApplicationId: number | null;
    defaultTestSessionId: number | null;
    defaultBugCodeFormat: BugCodeFormat;
}

export default function BugReportCreate({
    modules,
    applications,
    testSessions,
    defaultModuleId,
    defaultApplicationId,
    defaultTestSessionId,
    defaultBugCodeFormat,
}: BugReportCreateProps) {
    return (
        <AppShell title="Catat Bug Report">
            <Head title="Catat Bug Report" />

            <div className="space-y-5">
                <Link
                    href={
                        defaultTestSessionId
                            ? `/test-sessions/${defaultTestSessionId}`
                            : '/bug-reports'
                    }
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-slate-900"
                >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    <span>
                        {defaultTestSessionId
                            ? 'Kembali ke Test Session'
                            : 'Kembali ke Bug Reports'}
                    </span>
                </Link>

                <BugReportForm
                    modules={modules}
                    applications={applications}
                    testSessions={testSessions}
                    defaultModuleId={defaultModuleId}
                    defaultApplicationId={defaultApplicationId}
                    defaultTestSessionId={defaultTestSessionId}
                    defaultBugCodeFormat={defaultBugCodeFormat}
                    cancelHref={
                        defaultTestSessionId
                            ? `/test-sessions/${defaultTestSessionId}`
                            : '/bug-reports'
                    }
                />
            </div>
        </AppShell>
    );
}
