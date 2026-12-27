'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Database,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  ShieldCheck,
  Store,
  UserCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Barang, BarangInput, FilterStatusStok } from '@/types/barang';
import type { AuthApiResponse, SessionPayload } from '@/types/auth';
import {
  UnauthorizedError,
  createBarang,
  deleteBarang,
  fetchAllBarang,
  updateBarang,
} from '@/lib/api';
import { getStatusStok } from '@/lib/format';
import { cn } from '@/lib/utils';
import { SummaryCards } from '@/components/SummaryCards';
import { BarangTable } from '@/components/BarangTable';
import { BarangFormModal } from '@/components/BarangFormModal';
import { DeleteDialog } from '@/components/DeleteDialog';

export default function HomePage() {
  const router = useRouter();

  const [currentUser, setCurrentUser] = useState<SessionPayload | null>(null);
  const [dataSourceMode, setDataSourceMode] = useState<'gas' | 'demo'>('gas');
  const [needsSpreadsheet, setNeedsSpreadsheet] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [items, setItems] = useState<Barang[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Filter & Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedKategori, setSelectedKategori] = useState('semua');
  const [statusFilter, setStatusFilter] = useState<FilterStatusStok>('semua');

  // Modal & Mutation state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Barang | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingItem, setDeletingItem] = useState<Barang | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [updatingStockIds, setUpdatingStockIds] = useState<Set<string>>(
    () => new Set()
  );

  const handleUnauthorized = useCallback(() => {
    toast.error('Sesi Anda telah berakhir. Silakan login kembali.');
    router.replace('/login');
    router.refresh();
  }, [router]);

  const loadData = useCallback(
    async (showToastOnSuccess = false) => {
      setErrorMessage(null);
      try {
        const result = await fetchAllBarang();
        setItems(result.items);
        setNeedsSpreadsheet(result.needsSpreadsheet);
        if (showToastOnSuccess) {
          toast.success('Data stok berhasil diperbarui');
        }
      } catch (err) {
        if (err instanceof UnauthorizedError) {
          handleUnauthorized();
          return;
        }
        const message =
          err instanceof Error ? err.message : 'Gagal memuat data stok barang';
        setErrorMessage(message);
        toast.error(message);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [handleUnauthorized]
  );

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  useEffect(() => {
    let active = true;
    const loadCurrentUser = async () => {
      try {
        const res = await fetch('/api/auth/me', { cache: 'no-store' });
        if (res.status === 401) {
          if (active) {
            router.replace('/login');
          }
          return;
        }
        const payload = (await res.json()) as AuthApiResponse;
        if (active && payload.success && payload.data) {
          setCurrentUser(payload.data);
          if (payload.mode) {
            setDataSourceMode(payload.mode);
          }
        }
      } catch {
        // Abaikan error sementara untuk badge header
      }
    };
    void loadCurrentUser();
    return () => {
      active = false;
    };
  }, [router]);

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

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadData(true);
  };

  const kategoriOptions = useMemo(() => {
    const unique = new Set<string>();
    items.forEach((item) => {
      if (item.kategori.trim()) unique.add(item.kategori.trim());
    });
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'id-ID'));
  }, [items]);

  const baseFilteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchesKategori =
        selectedKategori === 'semua' || item.kategori === selectedKategori;
      if (!matchesKategori) return false;

      if (!query) return true;
      return (
        item.nama_barang.toLowerCase().includes(query) ||
        item.id.toLowerCase().includes(query)
      );
    });
  }, [items, searchQuery, selectedKategori]);

  const statusCounts = useMemo<Record<FilterStatusStok, number>>(() => {
    let tersedia = 0;
    let menipis = 0;
    let habis = 0;

    for (const item of baseFilteredItems) {
      const status = getStatusStok(item.stok).key;
      if (status === 'habis') habis += 1;
      else if (status === 'menipis') menipis += 1;
      else tersedia += 1;
    }

    return {
      semua: baseFilteredItems.length,
      tersedia,
      menipis,
      habis,
    };
  }, [baseFilteredItems]);

  const filteredItems = useMemo(() => {
    if (statusFilter === 'semua') return baseFilteredItems;
    return baseFilteredItems.filter(
      (item) => getStatusStok(item.stok).key === statusFilter
    );
  }, [baseFilteredItems, statusFilter]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedKategori('semua');
    setStatusFilter('semua');
  };

  const handleOpenCreate = () => {
    setEditingItem(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (item: Barang) => {
    setEditingItem(item);
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (values: BarangInput) => {
    setIsSubmitting(true);
    try {
      if (editingItem) {
        const updated = await updateBarang({
          id: editingItem.id,
          ...values,
        });
        setItems((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
        toast.success(`"${updated.nama_barang}" berhasil diperbarui`);
      } else {
        const created = await createBarang(values);
        setItems((prev) => [created, ...prev]);
        toast.success(`"${created.nama_barang}" berhasil ditambahkan`);
      }
      setIsFormOpen(false);
      setEditingItem(null);
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleUnauthorized();
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Gagal menyimpan data barang';
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickUpdateStock = async (item: Barang, delta: number) => {
    const nextStock = Math.max(0, item.stok + delta);
    if (nextStock === item.stok) return;

    setUpdatingStockIds((prev) => {
      const next = new Set(prev);
      next.add(item.id);
      return next;
    });

    try {
      const updated = await updateBarang({
        id: item.id,
        stok: nextStock,
      });
      setItems((prev) =>
        prev.map((row) => (row.id === updated.id ? updated : row))
      );
      toast.success(
        `Stok ${updated.nama_barang}: ${updated.stok} ${updated.satuan}`
      );
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleUnauthorized();
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Gagal memperbarui stok';
      toast.error(message);
    } finally {
      setUpdatingStockIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    setIsDeleting(true);
    try {
      await deleteBarang(deletingItem.id);
      setItems((prev) => prev.filter((item) => item.id !== deletingItem.id));
      toast.success('Barang berhasil dihapus');
      setDeletingItem(null);
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        handleUnauthorized();
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Gagal menghapus barang';
      toast.error(message);
    } finally {
      setIsDeleting(false);
    }
  };

  const warungTitle = currentUser?.nama_warung || 'Stok Warung';
  const isSuperadmin = currentUser?.role === 'superadmin';
  const hasSpreadsheetUrl = Boolean(currentUser?.spreadsheet_url);

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-slate-900">
                  {warungTitle}
                </h1>
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium',
                    dataSourceMode === 'gas'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-amber-200 bg-amber-50 text-amber-700'
                  )}
                >
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      dataSourceMode === 'gas'
                        ? 'bg-emerald-500'
                        : 'bg-amber-500'
                    )}
                  />
                  {dataSourceMode === 'gas' ? 'Google Sheets' : 'Mode Demo'}
                </span>
                {isSuperadmin && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                    <ShieldCheck className="h-3 w-3" />
                    Superadmin
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Pencatatan Stok Barang Real-Time
                {currentUser ? ` · @${currentUser.username}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {currentUser && (
              <div
                className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 lg:inline-flex"
                title={`Masuk sebagai ${currentUser.nama_warung} (@${currentUser.username})`}
              >
                <UserCircle2 className="h-4 w-4 text-indigo-600" />
                <span>{currentUser.username}</span>
              </div>
            )}

            {hasSpreadsheetUrl && currentUser?.spreadsheet_url && (
              <a
                href={currentUser.spreadsheet_url}
                target="_blank"
                rel="noopener noreferrer"
                title="Buka file Google Sheets warung ini"
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-sm font-medium text-emerald-700 transition hover:bg-emerald-100"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span className="hidden md:inline">Buka Spreadsheet</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}

            {isSuperadmin && (
              <Link
                href="/admin/warung"
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-700 transition hover:bg-indigo-100"
              >
                <Store className="h-4 w-4" />
                <span>Kelola Warung</span>
              </Link>
            )}

            {!needsSpreadsheet && (
              <>
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={isLoading || isRefreshing}
                  title="Muat ulang data terbaru"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RefreshCw
                    className={cn('h-4 w-4', isRefreshing && 'animate-spin')}
                  />
                  <span className="hidden sm:inline">Refresh</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenCreate}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                >
                  <Plus className="h-4 w-4" />
                  <span>Tambah Barang</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              title="Keluar dari akun"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-2xs transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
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

      {/* Main Content */}
      <main className="mx-auto max-w-7xl space-y-6 px-4 pt-6 sm:px-6 lg:px-8">
        {/* Demo Mode Info Banner */}
        {dataSourceMode === 'demo' && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs leading-relaxed text-amber-900 sm:text-sm">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p>
              <strong className="font-semibold">Mode Demo aktif</strong>{' '}
              (penyimpanan sementara di server). Untuk menghubungkan ke Google
              Sheets, atur{' '}
              <code className="rounded bg-amber-100/90 px-1.5 py-0.5 font-mono text-xs">
                GAS_URL
              </code>{' '}
              dan{' '}
              <code className="rounded bg-amber-100/90 px-1.5 py-0.5 font-mono text-xs">
                ADMIN_SECRET
              </code>{' '}
              di file{' '}
              <code className="rounded bg-amber-100/90 px-1.5 py-0.5 font-mono text-xs">
                .env.local
              </code>
              .
            </p>
          </div>
        )}

        {/* Error Banner */}
        {errorMessage && (
          <div className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100 sm:self-auto"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Coba Lagi
            </button>
          </div>
        )}

        {/* State khusus jika akun (misal superadmin) belum memiliki spreadsheet_id */}
        {!isLoading && needsSpreadsheet ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <Store className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-lg font-semibold text-slate-900">
              Akun belum terhubung ke Spreadsheet stok
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
              {isSuperadmin
                ? 'Akun Superadmin Anda tidak terikat ke satu warung tertentu. Anda dapat membuat warung baru dan meng-generate file Spreadsheet secara otomatis melalui menu Kelola Warung.'
                : 'Spreadsheet stok untuk akun ini belum diatur. Hubungi admin untuk menghubungkan spreadsheet_id pada tab Users.'}
            </p>
            {isSuperadmin && (
              <Link
                href="/admin/warung"
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700"
              >
                <Store className="h-4 w-4" />
                Buka Halaman Kelola Warung
              </Link>
            )}
          </section>
        ) : (
          <>
            {/* Summary Cards */}
            <SummaryCards
              items={items}
              isLoading={isLoading}
              activeStatusFilter={statusFilter}
              onSelectStatusFilter={setStatusFilter}
            />

            {/* Barang Table / Mobile Cards */}
            <BarangTable
              items={filteredItems}
              totalItemsCount={items.length}
              isLoading={isLoading}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              selectedKategori={selectedKategori}
              onKategoriChange={setSelectedKategori}
              kategoriOptions={kategoriOptions}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              statusCounts={statusCounts}
              updatingStockIds={updatingStockIds}
              onQuickUpdateStock={handleQuickUpdateStock}
              onEdit={handleOpenEdit}
              onDelete={setDeletingItem}
              onOpenCreate={handleOpenCreate}
              onResetFilters={handleResetFilters}
            />
          </>
        )}
      </main>

      {/* Modal Tambah / Edit Barang */}
      <BarangFormModal
        isOpen={isFormOpen}
        initialData={editingItem}
        existingCategories={kategoriOptions}
        isSubmitting={isSubmitting}
        onClose={() => {
          setIsFormOpen(false);
          setEditingItem(null);
        }}
        onSubmit={handleFormSubmit}
      />

      {/* Dialog Konfirmasi Hapus */}
      <DeleteDialog
        item={deletingItem}
        isDeleting={isDeleting}
        onClose={() => setDeletingItem(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
