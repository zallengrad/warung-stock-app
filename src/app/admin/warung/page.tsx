'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Store,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import type { WarungAccount } from '@/types/auth';
import {
  ForbiddenError,
  UnauthorizedError,
  createWarung,
  fetchWarungList,
} from '@/lib/api';
import { cn } from '@/lib/utils';

const createWarungFormSchema = z.object({
  nama_warung: z
    .string()
    .trim()
    .min(2, 'Nama warung wajib diisi minimal 2 karakter'),
  username: z
    .string()
    .trim()
    .min(3, 'Username wajib diisi minimal 3 karakter')
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      'Hanya huruf, angka, titik (.), underscore (_), atau strip (-)'
    ),
  password: z.string().min(6, 'Password wajib diisi minimal 6 karakter'),
  owner_email: z
    .string()
    .trim()
    .email('Format email tidak valid')
    .optional()
    .or(z.literal('')),
});

type CreateWarungFormValues = z.infer<typeof createWarungFormSchema>;

interface CreatedWarungResult {
  account: WarungAccount;
  plainPassword: string;
}

function generateRandomPassword(length = 10): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export default function AdminWarungPage() {
  const router = useRouter();

  const [warungList, setWarungList] = useState<WarungAccount[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [createdResult, setCreatedResult] =
    useState<CreatedWarungResult | null>(null);
  const [copiedCredentials, setCopiedCredentials] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<CreateWarungFormValues>({
    resolver: zodResolver(createWarungFormSchema),
    defaultValues: {
      nama_warung: '',
      username: '',
      password: '',
      owner_email: '',
    },
  });

  const loadWarungList = useCallback(
    async (showToast = false) => {
      setListError(null);
      try {
        const list = await fetchWarungList();
        setWarungList(list);
        if (showToast) {
          toast.success('Daftar warung diperbarui');
        }
      } catch (err) {
        if (err instanceof UnauthorizedError) {
          toast.error('Sesi Anda telah berakhir.');
          router.replace('/login');
          return;
        }
        if (err instanceof ForbiddenError) {
          toast.error('Halaman ini khusus untuk Superadmin.');
          router.replace('/');
          return;
        }
        const message =
          err instanceof Error ? err.message : 'Gagal memuat daftar warung.';
        setListError(message);
      } finally {
        setIsLoadingList(false);
        setIsRefreshing(false);
      }
    },
    [router]
  );

  useEffect(() => {
    void loadWarungList(false);
  }, [loadWarungList]);

  const handleGeneratePassword = () => {
    const generated = generateRandomPassword(10);
    setValue('password', generated, { shouldValidate: true });
    setShowPassword(true);
  };

  const onSubmit = async (values: CreateWarungFormValues) => {
    setFormError(null);
    setIsSubmitting(true);
    setCopiedCredentials(false);

    try {
      const account = await createWarung({
        nama_warung: values.nama_warung,
        username: values.username,
        password: values.password,
        owner_email: values.owner_email || undefined,
      });

      setCreatedResult({
        account,
        plainPassword: values.password,
      });
      setWarungList((prev) => [account, ...prev]);
      reset({
        nama_warung: '',
        username: '',
        password: '',
        owner_email: '',
      });

      if (account.share_warning) {
        toast.warning(account.share_warning);
      } else {
        toast.success(
          `Warung "${account.nama_warung}" & Spreadsheet berhasil dibuat!`
        );
      }
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        toast.error('Sesi berakhir. Silakan login kembali.');
        router.replace('/login');
        return;
      }
      if (err instanceof ForbiddenError) {
        toast.error('Hanya Superadmin yang dapat membuat warung baru.');
        router.replace('/');
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Gagal membuat warung baru.';
      setFormError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyCredentials = async () => {
    if (!createdResult) return;
    const { account, plainPassword } = createdResult;
    const appOrigin =
      typeof window !== 'undefined' ? window.location.origin : '';

    const lines = [
      `Akun Stok Warung - ${account.nama_warung}`,
      `Login Aplikasi: ${appOrigin}/login`,
      `Username: ${account.username}`,
      `Password: ${plainPassword}`,
    ];
    if (account.spreadsheet_url) {
      lines.push(`Link Rekap Spreadsheet: ${account.spreadsheet_url}`);
    }

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedCredentials(true);
      toast.success('Kredensial & link Spreadsheet berhasil disalin');
      setTimeout(() => setCopiedCredentials(false), 2500);
    } catch {
      toast.error('Gagal menyalin ke clipboard');
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      toast.success('Berhasil keluar');
      router.replace('/login');
      router.refresh();
    } catch {
      toast.error('Gagal keluar dari sesi');
      setIsLoggingOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-slate-900">
                  Kelola Warung
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                  <ShieldCheck className="h-3 w-3" />
                  Superadmin
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Auto-generate akun &amp; file Spreadsheet terpisah untuk setiap
                warung
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Dashboard</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-2xs transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
            >
              {isLoggingOut ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 pt-6 sm:px-6 lg:px-8">
        {/* Top Grid: Form + Success Result */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Form Tambah Warung Baru */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7">
            <div className="border-b border-slate-100 pb-4">
              <h2 className="text-base font-semibold text-slate-900">
                Tambah Warung &amp; Spreadsheet Baru
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Sistem akan otomatis menduplikasi{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">
                  Template_Stok_Warung
                </code>{' '}
                ke folder{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">
                  Database_Warung
                </code>{' '}
                dan mencatat akun di tab{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">
                  Users
                </code>
                .
              </p>
            </div>

            {formError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{formError}</span>
              </div>
            )}

            <form
              onSubmit={handleSubmit(onSubmit)}
              className="mt-5 space-y-4"
              noValidate
            >
              {/* Nama Warung */}
              <div>
                <label
                  htmlFor="nama_warung"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Nama Warung <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Store className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="nama_warung"
                    type="text"
                    placeholder="Contoh: Warung Maju Jaya"
                    disabled={isSubmitting}
                    {...register('nama_warung')}
                    className={cn(
                      'w-full rounded-lg border bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition focus:outline-none focus:ring-2 disabled:bg-slate-50',
                      errors.nama_warung
                        ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20'
                        : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
                    )}
                  />
                </div>
                {errors.nama_warung && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.nama_warung.message}
                  </p>
                )}
              </div>

              {/* Username & Password */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="username"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Username Login <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="username"
                      type="text"
                      placeholder="Contoh: warung_maju"
                      disabled={isSubmitting}
                      {...register('username')}
                      className={cn(
                        'w-full rounded-lg border bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition focus:outline-none focus:ring-2 disabled:bg-slate-50',
                        errors.username
                          ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20'
                          : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
                      )}
                    />
                  </div>
                  {errors.username && (
                    <p className="mt-1 text-xs text-rose-600">
                      {errors.username.message}
                    </p>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="password"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Password <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleGeneratePassword}
                      className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-50"
                    >
                      <Sparkles className="h-3 w-3" />
                      Buat Acak
                    </button>
                  </div>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Minimal 6 karakter"
                      disabled={isSubmitting}
                      {...register('password')}
                      className={cn(
                        'w-full rounded-lg border bg-white py-2.5 pr-10 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition focus:outline-none focus:ring-2 disabled:bg-slate-50',
                        errors.password
                          ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20'
                          : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
                      )}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      disabled={isSubmitting}
                      aria-label={
                        showPassword
                          ? 'Sembunyikan password'
                          : 'Tampilkan password'
                      }
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="mt-1 text-xs text-rose-600">
                      {errors.password.message}
                    </p>
                  )}
                </div>
              </div>

              {/* Email Pemilik (Opsional) */}
              <div>
                <label
                  htmlFor="owner_email"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Email Pemilik{' '}
                  <span className="font-normal text-slate-400">
                    (opsional &mdash; untuk auto-share akses lihat Spreadsheet)
                  </span>
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="owner_email"
                    type="email"
                    placeholder="Contoh: pemilik@gmail.com"
                    disabled={isSubmitting}
                    {...register('owner_email')}
                    className={cn(
                      'w-full rounded-lg border bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition focus:outline-none focus:ring-2 disabled:bg-slate-50',
                      errors.owner_email
                        ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20'
                        : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
                    )}
                  />
                </div>
                {errors.owner_email && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.owner_email.message}
                  </p>
                )}
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Membuat spreadsheet &amp; akun...</span>
                    </>
                  ) : (
                    <>
                      <Store className="h-4 w-4" />
                      <span>Buat Warung &amp; Generate Spreadsheet</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>

          {/* Panel Hasil Pembuatan / Panduan Singkat */}
          <section className="lg:col-span-5">
            {createdResult ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 shadow-xs">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-emerald-900">
                      Warung Berhasil Dibuat!
                    </h3>
                    <p className="mt-0.5 text-xs text-emerald-700">
                      Salin kredensial di bawah untuk diberikan kepada pemilik
                      warung.
                    </p>
                  </div>
                </div>

                {createdResult.account.share_warning && (
                  <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    {createdResult.account.share_warning}
                  </div>
                )}

                <dl className="mt-4 space-y-2.5 rounded-xl border border-emerald-200/80 bg-white p-4 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-xs text-slate-500">Nama Warung</dt>
                    <dd className="font-semibold text-slate-900">
                      {createdResult.account.nama_warung}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-xs text-slate-500">Username</dt>
                    <dd className="font-mono text-xs font-semibold text-slate-900">
                      {createdResult.account.username}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-xs text-slate-500">Password</dt>
                    <dd className="font-mono text-xs font-semibold text-slate-900">
                      {createdResult.plainPassword}
                    </dd>
                  </div>
                  {createdResult.account.owner_email && (
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-xs text-slate-500">
                        Email (Viewer)
                      </dt>
                      <dd className="truncate text-xs text-slate-700">
                        {createdResult.account.owner_email}
                      </dd>
                    </div>
                  )}
                </dl>

                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={handleCopyCredentials}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-emerald-700"
                  >
                    {copiedCredentials ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span>Tersalin!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        <span>Salin Kredensial</span>
                      </>
                    )}
                  </button>

                  {createdResult.account.spreadsheet_url && (
                    <a
                      href={createdResult.account.spreadsheet_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3.5 py-2 text-sm font-medium text-emerald-700 transition hover:bg-emerald-50"
                    >
                      <FileSpreadsheet className="h-4 w-4" />
                      <span>Buka Spreadsheet</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <h3 className="text-sm font-semibold text-slate-900">
                  Cara Kerja Multi-Warung
                </h3>
                <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-600">
                  <li className="flex items-start gap-2">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-[11px] font-semibold text-indigo-700">
                      1
                    </span>
                    <span>
                      Setiap warung baru otomatis memperoleh file Spreadsheet
                      sendiri (hasil salinan dari template) di folder Google
                      Drive{' '}
                      <strong className="text-slate-800">
                        Database_Warung
                      </strong>
                      .
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-[11px] font-semibold text-indigo-700">
                      2
                    </span>
                    <span>
                      Data stok tiap warung terisolasi penuh:{' '}
                      <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
                        spreadsheet_id
                      </code>{' '}
                      hanya dibaca di server dari HTTP-only cookie sesi.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-[11px] font-semibold text-indigo-700">
                      3
                    </span>
                    <span>
                      Jika email pemilik diisi, file Spreadsheet otomatis
                      dibagikan dengan izin <strong>Viewer</strong> agar pemilik
                      bisa melihat rekap tanpa merusak struktur kolom.
                    </span>
                  </li>
                </ul>
              </div>
            )}
          </section>
        </div>

        {/* Daftar Warung Terdaftar */}
        <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Daftar Akun &amp; Warung Terdaftar
              </h2>
              <p className="text-xs text-slate-500">
                Bersumber langsung dari tab{' '}
                <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px]">
                  Users
                </code>{' '}
                di DB_Master_Users
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsRefreshing(true);
                void loadWarungList(true);
              }}
              disabled={isLoadingList || isRefreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                className={cn('h-3.5 w-3.5', isRefreshing && 'animate-spin')}
              />
              Refresh
            </button>
          </div>

          {listError ? (
            <div className="p-5">
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{listError}</span>
              </div>
            </div>
          ) : isLoadingList ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="h-12 animate-pulse rounded-lg bg-slate-100"
                />
              ))}
            </div>
          ) : warungList.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              Belum ada akun warung terdaftar.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                    <th className="px-5 py-3">Nama Warung</th>
                    <th className="px-4 py-3">Username</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Email Pemilik</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Spreadsheet</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {warungList.map((warung) => (
                    <tr
                      key={`${warung.user_id}-${warung.username}`}
                      className="hover:bg-slate-50/80"
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-slate-900">
                          {warung.nama_warung}
                        </div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {warung.user_id}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-700">
                        {warung.username}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium',
                            warung.role === 'superadmin'
                              ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                              : 'border-slate-200 bg-slate-100 text-slate-700'
                          )}
                        >
                          {warung.role}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {warung.owner_email || '-'}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium',
                            warung.status === 'aktif'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-rose-200 bg-rose-50 text-rose-700'
                          )}
                        >
                          {warung.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {warung.spreadsheet_url ? (
                          <a
                            href={warung.spreadsheet_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100"
                          >
                            <FileSpreadsheet className="h-3.5 w-3.5" />
                            <span>Buka</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
