import {
    AppWindow,
    Bug,
    ClipboardList,
    FilePlus2,
    History,
    Layers,
    LayoutDashboard,
    Settings,
    type LucideIcon,
} from 'lucide-react';

export interface NavItem {
    label: string;
    href: string;
    icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
    { label: 'Dashboard', href: '/', icon: LayoutDashboard },
    { label: 'Modules', href: '/modules', icon: Layers },
    { label: 'Applications', href: '/applications', icon: AppWindow },
    { label: 'Test Sessions', href: '/test-sessions', icon: ClipboardList },
    { label: 'Bug Reports', href: '/bug-reports', icon: Bug },
    { label: 'Report Builder', href: '/report-builder', icon: FilePlus2 },
    { label: 'Report History', href: '/report-history', icon: History },
    { label: 'Settings', href: '/settings', icon: Settings },
];
