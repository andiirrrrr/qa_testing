import { useEffect, useState, type ReactNode } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { ChevronRight, LogOut, Menu, X } from 'lucide-react';
import { NAV_ITEMS } from '@/components/navigation';
import { Alert } from '@/components/ui/Alert';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { SharedPageProps } from '@/types';

interface AppShellProps {
    title: string;
    children: ReactNode;
}

export function AppShell({ title, children }: AppShellProps) {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [logoutOpen, setLogoutOpen] = useState(false);
    const [loggingOut, setLoggingOut] = useState(false);
    const [dismissedFlash, setDismissedFlash] = useState<string | null>(null);
    const { props, url } = usePage<SharedPageProps>();
    const user = props.auth.user;
    const flashMessage = props.flash?.success || props.flash?.error || null;
    const flashVariant = props.flash?.error ? 'error' : 'success';

    useEffect(() => {
        setDismissedFlash(null);
    }, [props.flash?.success, props.flash?.error]);

    const currentPath = url.split('?')[0];

    function isActive(href: string): boolean {
        return href === '/' ? currentPath === '/' : currentPath.startsWith(href);
    }

    function handleConfirmLogout() {
        setLoggingOut(true);
        router.post(
            '/logout',
            {},
            {
                onFinish: () => {
                    setLoggingOut(false);
                    setLogoutOpen(false);
                },
            },
        );
    }

    const sidebarContent = (
        <div className="flex h-full flex-col bg-white">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
                <div className="min-w-0">
                    <div className="flex items-center gap-2">
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-xs font-semibold tracking-tight text-white">
                            QA
                        </span>
                        <span className="truncate text-sm font-semibold tracking-tight text-slate-900">
                            Bug Docs
                        </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        Personal QA Documentation
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => setSidebarOpen(false)}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
                    aria-label="Tutup navigasi"
                >
                    <X className="h-4 w-4" />
                </button>
            </div>

            <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4" aria-label="Menu utama">
                {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item.href);
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setSidebarOpen(false)}
                            className={[
                                'group flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition',
                                active
                                    ? 'bg-slate-100 text-slate-900'
                                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                            ].join(' ')}
                        >
                            <Icon
                                className={`h-4 w-4 shrink-0 ${
                                    active
                                        ? 'text-brand-600'
                                        : 'text-slate-400 group-hover:text-slate-600'
                                }`}
                                aria-hidden="true"
                            />
                            <span className="truncate">{item.label}</span>
                        </Link>
                    );
                })}
            </nav>

            <div className="border-t border-slate-200 p-3">
                <div className="flex items-center justify-between gap-2 rounded-lg px-2 py-2">
                    <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{user?.name}</p>
                        <p className="truncate text-xs text-slate-500">{user?.email}</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setLogoutOpen(true)}
                        className="shrink-0 rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-red-600"
                        title="Logout"
                        aria-label="Logout"
                    >
                        <LogOut className="h-4 w-4" />
                    </button>
                </div>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-slate-50">
            <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-slate-200 lg:block">
                {sidebarContent}
            </aside>

            {sidebarOpen && (
                <div className="fixed inset-0 z-40 lg:hidden">
                    <div
                        className="fixed inset-0 bg-slate-900/35"
                        onClick={() => setSidebarOpen(false)}
                        aria-hidden="true"
                    />
                    <aside className="fixed inset-y-0 left-0 z-50 w-64 border-r border-slate-200">
                        {sidebarContent}
                    </aside>
                </div>
            )}

            <div className="flex min-h-screen flex-col lg:pl-60">
                <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
                    <div className="flex min-w-0 items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setSidebarOpen(true)}
                            className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
                            aria-label="Buka navigasi"
                        >
                            <Menu className="h-5 w-5" />
                        </button>

                        <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs text-slate-500">
                                <span>QA Workspace</span>
                                <ChevronRight
                                    className="h-3.5 w-3.5 text-slate-400"
                                    aria-hidden="true"
                                />
                                <span className="truncate font-medium text-slate-700">{title}</span>
                            </div>
                            <h1 className="truncate text-base font-semibold tracking-tight text-slate-900">
                                {title}
                            </h1>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => setLogoutOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                        <LogOut className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                        <span>Logout</span>
                    </button>
                </header>

                <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
                    {flashMessage && dismissedFlash !== flashMessage && (
                        <div className="mb-5">
                            <Alert
                                variant={flashVariant}
                                message={flashMessage}
                                onDismiss={() => setDismissedFlash(flashMessage)}
                            />
                        </div>
                    )}
                    {children}
                </main>
            </div>

            <ConfirmDialog
                open={logoutOpen}
                title="Keluar dari aplikasi?"
                description="Sesi Anda saat ini akan diakhiri. Anda perlu login kembali untuk mengakses dokumentasi QA."
                confirmLabel="Ya, Logout"
                cancelLabel="Batal"
                variant="danger"
                loading={loggingOut}
                onConfirm={handleConfirmLogout}
                onCancel={() => setLogoutOpen(false)}
            />
        </div>
    );
}
