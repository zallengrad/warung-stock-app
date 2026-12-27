'use client';

import {
  Filter,
  Loader2,
  Minus,
  PackageOpen,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Barang, FilterStatusStok } from '@/types/barang';
import {
  formatNumber,
  formatRupiah,
  formatUpdatedAt,
  getStatusStok,
} from '@/lib/format';
import { cn } from '@/lib/utils';

interface BarangTableProps {
  items: Barang[];
  totalItemsCount: number;
  isLoading: boolean;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedKategori: string;
  onKategoriChange: (value: string) => void;
  kategoriOptions: string[];
  statusFilter: FilterStatusStok;
  onStatusFilterChange: (value: FilterStatusStok) => void;
  statusCounts: Record<FilterStatusStok, number>;
  updatingStockIds: Set<string>;
  onQuickUpdateStock: (item: Barang, delta: number) => void;
  onEdit: (item: Barang) => void;
  onDelete: (item: Barang) => void;
  onOpenCreate: () => void;
  onResetFilters: () => void;
}

const STATUS_CHIPS: { value: FilterStatusStok; label: string }[] = [
  { value: 'semua', label: 'Semua' },
  { value: 'tersedia', label: 'Tersedia' },
  { value: 'menipis', label: 'Menipis' },
  { value: 'habis', label: 'Habis' },
];

export function BarangTable({
  items,
  totalItemsCount,
  isLoading,
  searchQuery,
  onSearchChange,
  selectedKategori,
  onKategoriChange,
  kategoriOptions,
  statusFilter,
  onStatusFilterChange,
  statusCounts,
  updatingStockIds,
  onQuickUpdateStock,
  onEdit,
  onDelete,
  onOpenCreate,
  onResetFilters,
}: BarangTableProps) {
  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedKategori !== 'semua' ||
    statusFilter !== 'semua';

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
      {/* Toolbar Search & Filter */}
      <div className="border-b border-slate-200 p-4 sm:p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          {/* Search Input */}
          <div className="relative flex-1 md:max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari nama barang atau ID (contoh: BRG-...)"
              aria-label="Cari barang"
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-2 pr-9 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Hapus pencarian"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Filter Kategori */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 md:w-52 md:flex-none">
              <Filter className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <select
                value={selectedKategori}
                onChange={(e) => onKategoriChange(e.target.value)}
                aria-label="Filter kategori"
                className="w-full appearance-none rounded-lg border border-slate-200 bg-white py-2 pr-8 pl-9 text-sm text-slate-700 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="semua">Semua Kategori</option>
                {kategoriOptions.map((kategori) => (
                  <option key={kategori} value={kategori}>
                    {kategori}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-slate-400">
                ▾
              </span>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
              >
                <X className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Status Chips */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter status stok"
          >
            {STATUS_CHIPS.map((chip) => {
              const isActive = statusFilter === chip.value;
              return (
                <button
                  key={chip.value}
                  type="button"
                  onClick={() => onStatusFilterChange(chip.value)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition',
                    isActive
                      ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                  )}
                >
                  <span>{chip.label}</span>
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.25 text-[11px] tabular-nums',
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-600'
                    )}
                  >
                    {formatNumber(statusCounts[chip.value])}
                  </span>
                </button>
              );
            })}
          </div>

          {!isLoading && (
            <p className="text-xs text-slate-500 tabular-nums">
              Menampilkan{' '}
              <span className="font-semibold text-slate-700">
                {formatNumber(items.length)}
              </span>{' '}
              dari{' '}
              <span className="font-semibold text-slate-700">
                {formatNumber(totalItemsCount)}
              </span>{' '}
              barang
            </p>
          )}
        </div>
      </div>

      {/* Loading Skeleton */}
      {isLoading ? (
        <div className="p-4 sm:p-5">
          {/* Desktop skeleton */}
          <div className="hidden space-y-3 md:block">
            {[0, 1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="grid grid-cols-12 items-center gap-4 rounded-lg border border-slate-100 px-3 py-3.5"
              >
                <div className="col-span-3 space-y-1.5">
                  <div className="h-4 w-40 animate-pulse rounded bg-slate-200" />
                  <div className="h-3 w-28 animate-pulse rounded bg-slate-100" />
                </div>
                <div className="col-span-2">
                  <div className="h-5 w-20 animate-pulse rounded-full bg-slate-100" />
                </div>
                <div className="col-span-2">
                  <div className="h-7 w-24 animate-pulse rounded-lg bg-slate-200" />
                </div>
                <div className="col-span-2 space-y-1">
                  <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
                  <div className="h-3 w-20 animate-pulse rounded bg-slate-100" />
                </div>
                <div className="col-span-2">
                  <div className="h-5 w-20 animate-pulse rounded-full bg-slate-100" />
                </div>
                <div className="col-span-1 flex justify-end gap-2">
                  <div className="h-8 w-8 animate-pulse rounded-lg bg-slate-100" />
                  <div className="h-8 w-8 animate-pulse rounded-lg bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
          {/* Mobile skeleton */}
          <div className="space-y-3 md:hidden">
            {[0, 1, 2].map((card) => (
              <div
                key={card}
                className="space-y-3 rounded-xl border border-slate-200 p-4"
              >
                <div className="flex items-start justify-between">
                  <div className="space-y-1.5">
                    <div className="h-4 w-40 animate-pulse rounded bg-slate-200" />
                    <div className="h-3 w-28 animate-pulse rounded bg-slate-100" />
                  </div>
                  <div className="h-5 w-16 animate-pulse rounded-full bg-slate-100" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
                  <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : items.length === 0 ? (
        /* Empty State */
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <PackageOpen className="h-7 w-7" />
          </div>
          {totalItemsCount === 0 ? (
            <>
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                Belum ada data barang
              </h3>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                Mulai catat stok barang warung Anda agar ketersediaan dan harga
                lebih mudah dipantau.
              </p>
              <button
                type="button"
                onClick={onOpenCreate}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                Tambah Barang Pertama
              </button>
            </>
          ) : (
            <>
              <h3 className="mt-4 text-base font-semibold text-slate-900">
                Barang tidak ditemukan
              </h3>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                Tidak ada barang yang cocok dengan kata kunci atau filter yang
                sedang aktif.
              </p>
              <button
                type="button"
                onClick={onResetFilters}
                className="mt-5 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                <X className="h-4 w-4" />
                Reset Semua Filter
              </button>
            </>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table (>= 768px) */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  <th className="px-5 py-3.5">Barang &amp; ID</th>
                  <th className="px-4 py-3.5">Kategori</th>
                  <th className="px-4 py-3.5">Stok</th>
                  <th className="px-4 py-3.5">Satuan</th>
                  <th className="px-4 py-3.5 text-right">Harga Beli</th>
                  <th className="px-4 py-3.5 text-right">Harga Jual</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Terakhir Diubah</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const status = getStatusStok(item.stok);
                  const isUpdating = updatingStockIds.has(item.id);
                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-slate-900">
                          {item.nama_barang}
                        </div>
                        <div className="mt-0.5 font-mono text-xs text-slate-400">
                          {item.id}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {item.kategori}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                          <button
                            type="button"
                            disabled={item.stok <= 0 || isUpdating}
                            onClick={() => onQuickUpdateStock(item, -1)}
                            aria-label={`Kurangi stok ${item.nama_barang}`}
                            title="Kurangi 1 stok"
                            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-600 transition hover:bg-white hover:text-slate-900 hover:shadow-2xs disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="flex min-w-[2.5rem] items-center justify-center px-1 text-center font-semibold text-slate-900 tabular-nums">
                            {isUpdating ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                            ) : (
                              formatNumber(item.stok)
                            )}
                          </span>
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => onQuickUpdateStock(item, 1)}
                            aria-label={`Tambah stok ${item.nama_barang}`}
                            title="Tambah 1 stok"
                            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-600 transition hover:bg-white hover:text-indigo-600 hover:shadow-2xs disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-slate-600">
                        {item.satuan}
                      </td>

                      <td className="px-4 py-3.5 text-right text-slate-600 tabular-nums">
                        {formatRupiah(item.harga_beli)}
                      </td>

                      <td className="px-4 py-3.5 text-right font-semibold text-slate-900 tabular-nums">
                        {formatRupiah(item.harga_jual)}
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
                            status.badgeClass
                          )}
                        >
                          <span
                            className={cn(
                              'h-1.5 w-1.5 rounded-full',
                              status.dotClass
                            )}
                          />
                          {status.label}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-xs whitespace-nowrap text-slate-500">
                        {formatUpdatedAt(item.updated_at)}
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onEdit(item)}
                            aria-label={`Edit ${item.nama_barang}`}
                            title="Edit barang"
                            className="rounded-lg p-2 text-slate-500 transition hover:bg-indigo-50 hover:text-indigo-600"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(item)}
                            aria-label={`Hapus ${item.nama_barang}`}
                            title="Hapus barang"
                            className="rounded-lg p-2 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List (< 768px) */}
          <div className="divide-y divide-slate-200 md:hidden">
            {items.map((item) => {
              const status = getStatusStok(item.stok);
              const isUpdating = updatingStockIds.has(item.id);
              return (
                <article key={item.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-semibold text-slate-900">
                        {item.nama_barang}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] text-slate-400">
                          {item.id}
                        </span>
                        <span className="inline-flex items-center rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {item.kategori}
                        </span>
                      </div>
                    </div>
                    <span
                      className={cn(
                        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
                        status.badgeClass
                      )}
                    >
                      <span
                        className={cn(
                          'h-1.5 w-1.5 rounded-full',
                          status.dotClass
                        )}
                      />
                      {status.label}
                    </span>
                  </div>

                  {/* Harga Beli & Harga Jual */}
                  <div className="mt-3 grid grid-cols-2 gap-2.5 rounded-lg bg-slate-50 p-3">
                    <div>
                      <p className="text-[11px] font-medium text-slate-500">
                        Harga Beli
                      </p>
                      <p className="mt-0.5 text-sm font-medium text-slate-700 tabular-nums">
                        {formatRupiah(item.harga_beli)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-slate-500">
                        Harga Jual
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                        {formatRupiah(item.harga_jual)}
                      </p>
                    </div>
                  </div>

                  {/* Quick Stock + Actions */}
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                        <button
                          type="button"
                          disabled={item.stok <= 0 || isUpdating}
                          onClick={() => onQuickUpdateStock(item, -1)}
                          aria-label={`Kurangi stok ${item.nama_barang}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 transition hover:bg-white hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="flex min-w-[2.5rem] items-center justify-center px-1 text-sm font-semibold text-slate-900 tabular-nums">
                          {isUpdating ? (
                            <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                          ) : (
                            formatNumber(item.stok)
                          )}
                        </span>
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => onQuickUpdateStock(item, 1)}
                          aria-label={`Tambah stok ${item.nama_barang}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 transition hover:bg-white hover:text-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                      <span className="text-xs font-medium text-slate-500">
                        {item.satuan}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEdit(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(item)}
                        aria-label={`Hapus ${item.nama_barang}`}
                        className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="mt-2.5 text-[11px] text-slate-400">
                    Diubah: {formatUpdatedAt(item.updated_at)}
                  </p>
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
