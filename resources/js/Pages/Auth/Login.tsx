import { useState, type FormEvent } from 'react';
import { Head, useForm } from '@inertiajs/react';
import { Eye, EyeOff } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Spinner } from '@/components/ui/Spinner';

interface LoginProps {
    databaseConnected: boolean;
}

export default function Login({ databaseConnected }: LoginProps) {
    const [showPassword, setShowPassword] = useState(false);

    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({
        email: '',
        password: '',
        remember: true,
    });

    function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        clearErrors();
        post('/login', {
            onFinish: () => reset('password'),
        });
    }

    const firstError = errors.email || errors.password;

    return (
        <>
            <Head title="Masuk" />
            <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10">
                <div className="w-full max-w-sm">
                    <div className="mb-7 text-center">
                        <span className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-sm font-semibold tracking-tight text-white">
                            QA
                        </span>
                        <h1 className="mt-4 text-xl font-semibold tracking-tight text-slate-900">
                            QA Bug Report Generator
                        </h1>
                        <p className="mt-1 text-sm text-slate-500">
                            Masuk untuk mengelola dokumentasi pengujian Anda.
                        </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-6">
                        {firstError && (
                            <div className="mb-4">
                                <Alert variant="error" message={firstError} />
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                            <div>
                                <label
                                    htmlFor="email"
                                    className="block text-sm font-medium text-slate-700"
                                >
                                    Email
                                </label>
                                <input
                                    id="email"
                                    type="email"
                                    autoComplete="email"
                                    placeholder="admin@qa-local.test"
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    className={`mt-1.5 block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                                        errors.email
                                            ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                            : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
                                    }`}
                                />
                                {errors.email && (
                                    <p className="mt-1 text-xs text-red-600">{errors.email}</p>
                                )}
                            </div>

                            <div>
                                <label
                                    htmlFor="password"
                                    className="block text-sm font-medium text-slate-700"
                                >
                                    Kata Sandi
                                </label>
                                <div className="relative mt-1.5">
                                    <input
                                        id="password"
                                        type={showPassword ? 'text' : 'password'}
                                        autoComplete="current-password"
                                        placeholder="••••••••"
                                        value={data.password}
                                        onChange={(e) => setData('password', e.target.value)}
                                        className={`block w-full rounded-lg border bg-white py-2 pl-3 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                                            errors.password
                                                ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                                                : 'border-slate-300 focus:border-brand-500 focus:ring-brand-100'
                                        }`}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
                                        aria-label={
                                            showPassword
                                                ? 'Sembunyikan kata sandi'
                                                : 'Tampilkan kata sandi'
                                        }
                                    >
                                        {showPassword ? (
                                            <EyeOff className="h-4 w-4" />
                                        ) : (
                                            <Eye className="h-4 w-4" />
                                        )}
                                    </button>
                                </div>
                                {errors.password && (
                                    <p className="mt-1 text-xs text-red-600">{errors.password}</p>
                                )}
                            </div>

                            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
                                <input
                                    type="checkbox"
                                    checked={data.remember}
                                    onChange={(e) => setData('remember', e.target.checked)}
                                    className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                                />
                                <span>Tetap masuk di perangkat ini</span>
                            </label>

                            <button
                                type="submit"
                                disabled={processing}
                                className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:opacity-60"
                            >
                                {processing && <Spinner className="h-4 w-4 text-white" />}
                                <span>{processing ? 'Memproses...' : 'Masuk'}</span>
                            </button>
                        </form>
                    </div>

                    <div className="mt-5 flex items-center justify-center gap-2 text-xs text-slate-500">
                        <span
                            className={`h-2 w-2 rounded-full ${
                                databaseConnected ? 'bg-emerald-500' : 'bg-red-500'
                            }`}
                            aria-hidden="true"
                        />
                        <span>
                            {databaseConnected
                                ? 'Laravel, Inertia & MySQL terhubung'
                                : 'Koneksi database gagal'}
                        </span>
                    </div>
                </div>
            </div>
        </>
    );
}
