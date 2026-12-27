'use client';

import { AlertTriangle, Boxes, PackageX, Wallet } from 'lucide-react';
import type { Barang, FilterStatusStok } from '@/types/barang';
import { formatNumber, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';

interface SummaryCardsProps {
  items: Barang[];
  isLoading: boolean;
  activeStatusFilter: FilterStatusStok;
  onSelectStatusFilter: (status: FilterStatusStok) => void;
}

export function SummaryCards({
  items,
  isLoading,
  activeStatusFilter,
  onSelectStatusFilter,
}: SummaryCardsProps) {
  const totalJenis = items.length;
  const totalUnit = items.reduce((sum, item) => sum + item.stok, 0);
  const stokMenipis = items.filter(
    (item) => item.stok > 0 && item.stok <= 5
  ).length;
  const stokHabis = items.filter((item) => item.stok <= 0).length;
  const estimasiNilaiJual = items.reduce(
    (sum, item) => sum + item.stok * item.harga_jual,
    0
  );
  const estimasiNilaiModal = items.reduce(
    (sum, item) => sum + item.stok * item.harga_beli,
    0
  );

  if (isLoading) {
    return (
      <section
        aria-label="Ringkasan Stok"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
              <div className="h-9 w-9 animate-pulse rounded-lg bg-slate-100" />
            </div>
            <div className="mt-4 h-8 w-24 animate-pulse rounded bg-slate-200" />
            <div className="mt-2 h-3.5 w-32 animate-pulse rounded bg-slate-100" />
          </div>
        ))}
      </section>
    );
  }

  return (
    <section
      aria-label="Ringkasan Stok"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {/* Total Jenis Barang */}
      <button
        type="button"
        onClick={() => onSelectStatusFilter('semua')}
        className={cn(
          'group rounded-xl border bg-white p-5 text-left shadow-xs transition hover:border-indigo-300 hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30',
          activeStatusFilter === 'semua'
            ? 'border-indigo-300 ring-1 ring-indigo-200'
            : 'border-slate-200'
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-slate-500">
            Total Jenis Barang
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 transition group-hover:bg-indigo-100">
            <Boxes className="h-5 w-5" />
          </span>
        </div>
        <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
          {formatNumber(totalJenis)}
        </p>
        <p className="mt-1 text-xs text-slate-500 tabular-nums">
          Total {formatNumber(totalUnit)} unit tercatat
        </p>
      </button>

      {/* Stok Menipis */}
      <button
        type="button"
        onClick={() =>
          onSelectStatusFilter(
            activeStatusFilter === 'menipis' ? 'semua' : 'menipis'
          )
        }
        className={cn(
          'group rounded-xl border bg-white p-5 text-left shadow-xs transition hover:border-amber-300 hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30',
          activeStatusFilter === 'menipis'
            ? 'border-amber-300 ring-1 ring-amber-200'
            : 'border-slate-200'
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-slate-500">
            Stok Menipis
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600 transition group-hover:bg-amber-100">
            <AlertTriangle className="h-5 w-5" />
          </span>
        </div>
        <p className="mt-3 text-2xl font-bold tracking-tight text-amber-700 tabular-nums">
          {formatNumber(stokMenipis)}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Stok tersisa 1 &ndash; 5 unit
        </p>
      </button>

      {/* Stok Habis */}
      <button
        type="button"
        onClick={() =>
          onSelectStatusFilter(
            activeStatusFilter === 'habis' ? 'semua' : 'habis'
          )
        }
        className={cn(
          'group rounded-xl border bg-white p-5 text-left shadow-xs transition hover:border-rose-300 hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-rose-500/30',
          activeStatusFilter === 'habis'
            ? 'border-rose-300 ring-1 ring-rose-200'
            : 'border-slate-200'
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-slate-500">Stok Habis</span>
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600 transition group-hover:bg-rose-100">
            <PackageX className="h-5 w-5" />
          </span>
        </div>
        <p className="mt-3 text-2xl font-bold tracking-tight text-rose-700 tabular-nums">
          {formatNumber(stokHabis)}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Perlu segera restok (0 unit)
        </p>
      </button>

      {/* Estimasi Nilai Stok */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-slate-500">
            Estimasi Nilai Stok
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <Wallet className="h-5 w-5" />
          </span>
        </div>
        <p className="mt-3 truncate text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
          {formatRupiah(estimasiNilaiJual)}
        </p>
        <p className="mt-1 truncate text-xs text-slate-500 tabular-nums">
          Modal: {formatRupiah(estimasiNilaiModal)}
        </p>
      </div>
    </section>
  );
}
