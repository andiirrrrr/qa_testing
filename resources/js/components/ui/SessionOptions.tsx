import { PLATFORM_LABELS } from '@/utils/format';
import type { ApplicationOption, ModuleOption, TestSessionOption } from '@/types';

interface SessionOptionsProps {
    sessions: TestSessionOption[];
    modules: ModuleOption[];
    applications: ApplicationOption[];
}

/**
 * `<option>` list for a test session `<select>`, grouped per module. The label repeats the
 * application (or module) and platform so it stays readable once the dropdown is closed.
 */
export function SessionOptions({ sessions, modules, applications }: SessionOptionsProps) {
    function label(session: TestSessionOption, module: ModuleOption): string {
        const application = applications.find((a) => a.id === session.application_id);
        const context = [
            application?.name ?? module.code ?? module.name,
            session.platform ? PLATFORM_LABELS[session.platform] : null,
        ]
            .filter(Boolean)
            .join(' · ');

        return `[${session.session_code}] ${context} — ${session.name}`;
    }

    return modules.map((module) => {
        const moduleSessions = sessions.filter((s) => s.module_id === module.id);

        if (moduleSessions.length === 0) {
            return null;
        }

        return (
            <optgroup key={module.id} label={module.name}>
                {moduleSessions.map((session) => (
                    <option key={session.id} value={session.id}>
                        {label(session, module)}
                    </option>
                ))}
            </optgroup>
        );
    });
}
