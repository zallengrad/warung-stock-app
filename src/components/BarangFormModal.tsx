'use client';

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, PackagePlus, PencilLine, X } from 'lucide-react';
import {
  KATEGORI_DEFAULT,
  SATUAN_DEFAULT,
  type Barang,
  type BarangInput,
} from '@/types/barang';
import { formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';

const barangFormSchema = z.object({
  nama_barang: z
    .string()
    .trim()
    .min(2, 'Nama barang wajib diisi minimal 2 karakter'),
  kategori: z.string().trim().min(1, 'Kategori wajib diisi'),
  stok: z.coerce
    .number({ invalid_type_error: 'Stok harus berupa angka' })
    .int('Stok harus berupa bilangan bulat')
    .min(0, 'Stok tidak boleh kurang dari 0'),
  satuan: z.string().trim().min(1, 'Satuan wajib diisi'),
  harga_beli: z.coerce
    .number({ invalid_type_error: 'Harga beli harus berupa angka' })
    .min(0, 'Harga beli minimal Rp 0'),
  harga_jual: z.coerce
    .number({ invalid_type_error: 'Harga jual harus berupa angka' })
    .min(0, 'Harga jual minimal Rp 0'),
});

type BarangFormValues = z.infer<typeof barangFormSchema>;

interface BarangFormModalProps {
  isOpen: boolean;
  initialData: Barang | null;
  existingCategories: string[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (values: BarangInput) => Promise<void>;
}

export function BarangFormModal({
  isOpen,
  initialData,
  existingCategories,
  isSubmitting,
  onClose,
  onSubmit,
}: BarangFormModalProps) {
  const isEditMode = Boolean(initialData);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<BarangFormValues>({
    resolver: zodResolver(barangFormSchema),
    defaultValues: {
      nama_barang: '',
      kategori: 'Sembako',
      stok: 0,
      satuan: 'pcs',
      harga_beli: 0,
      harga_jual: 0,
    },
  });

  useEffect(() => {
    if (!isOpen) return;

    if (initialData) {
      reset({
        nama_barang: initialData.nama_barang,
        kategori: initialData.kategori || 'Lainnya',
        stok: initialData.stok,
        satuan: initialData.satuan || 'pcs',
        harga_beli: initialData.harga_beli,
        harga_jual: initialData.harga_jual,
      });
    } else {
      reset({
        nama_barang: '',
        kategori: 'Sembako',
        stok: 0,
        satuan: 'pcs',
        harga_beli: 0,
        harga_jual: 0,
      });
    }
  }, [isOpen, initialData, reset]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const hargaBeli = Number(watch('harga_beli')) || 0;
  const hargaJual = Number(watch('harga_jual')) || 0;
  const margin = hargaJual - hargaBeli;

  const mergedCategories = Array.from(
    new Set([...KATEGORI_DEFAULT, ...existingCategories])
  );

  const handleFormSubmit = async (values: BarangFormValues) => {
    await onSubmit({
      nama_barang: values.nama_barang,
      kategori: values.kategori,
      stok: values.stok,
      satuan: values.satuan,
      harga_beli: values.harga_beli,
      harga_jual: values.harga_jual,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="barang-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              {isEditMode ? (
                <PencilLine className="h-5 w-5" />
              ) : (
                <PackagePlus className="h-5 w-5" />
              )}
            </span>
            <div>
              <h2
                id="barang-modal-title"
                className="text-base font-semibold text-slate-900"
              >
                {isEditMode ? 'Edit Data Barang' : 'Tambah Barang Baru'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEditMode
                  ? `ID: ${initialData?.id}`
                  : 'Isi detail barang untuk dicatat ke stok.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Tutup modal"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form */}
        <form
          onSubmit={handleSubmit(handleFormSubmit)}
          className="space-y-4 px-6 py-5"
          noValidate
        >
          {/* Nama Barang */}
          <div>
            <label
              htmlFor="nama_barang"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Nama Barang <span className="text-rose-500">*</span>
            </label>
            <input
              id="nama_barang"
              type="text"
              placeholder="Contoh: Beras Pandan Wangi 5kg"
              disabled={isSubmitting}
              {...register('nama_barang')}
              className={cn(
                'w-full rounded-lg border px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition focus:outline-none focus:ring-2',
                errors.nama_barang
                  ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
              )}
            />
            {errors.nama_barang && (
              <p className="mt-1 text-xs text-rose-600">
                {errors.nama_barang.message}
              </p>
            )}
          </div>

          {/* Kategori */}
          <div>
            <label
              htmlFor="kategori"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Kategori <span className="text-rose-500">*</span>
            </label>
            <input
              id="kategori"
              type="text"
              list="kategori-options"
              placeholder="Pilih atau ketik kategori baru"
              disabled={isSubmitting}
              {...register('kategori')}
              className={cn(
                'w-full rounded-lg border px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition focus:outline-none focus:ring-2',
                errors.kategori
                  ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
              )}
            />
            <datalist id="kategori-options">
              {mergedCategories.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {KATEGORI_DEFAULT.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() =>
                    setValue('kategori', cat, { shouldValidate: true })
                  }
                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  {cat}
                </button>
              ))}
            </div>
            {errors.kategori && (
              <p className="mt-1 text-xs text-rose-600">
                {errors.kategori.message}
              </p>
            )}
          </div>

          {/* Stok & Satuan */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="stok"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Jumlah Stok <span className="text-rose-500">*</span>
              </label>
              <input
                id="stok"
                type="number"
                min={0}
                step={1}
                disabled={isSubmitting}
                {...register('stok')}
                className={cn(
                  'w-full rounded-lg border px-3.5 py-2 text-sm text-slate-900 tabular-nums transition focus:outline-none focus:ring-2',
                  errors.stok
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20'
                    : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
                )}
              />
              {errors.stok && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.stok.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="satuan"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Satuan <span className="text-rose-500">*</span>
              </label>
              <input
                id="satuan"
                type="text"
                list="satuan-options"
                placeholder="pcs, kg, sak, dus..."
                disabled={isSubmitting}
                {...register('satuan')}
                className={cn(
                  'w-full rounded-lg border px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition focus:outline-none focus:ring-2',
                  errors.satuan
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20'
                    : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
                )}
              />
              <datalist id="satuan-options">
                {SATUAN_DEFAULT.map((unit) => (
                  <option key={unit} value={unit} />
                ))}
              </datalist>
              {errors.satuan && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.satuan.message}
                </p>
              )}
            </div>
          </div>

          {/* Harga Beli & Harga Jual */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="harga_beli"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Harga Beli / Modal (Rp)
              </label>
              <input
                id="harga_beli"
                type="number"
                min={0}
                step={100}
                disabled={isSubmitting}
                {...register('harga_beli')}
                className={cn(
                  'w-full rounded-lg border px-3.5 py-2 text-sm text-slate-900 tabular-nums transition focus:outline-none focus:ring-2',
                  errors.harga_beli
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20'
                    : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
                )}
              />
              {errors.harga_beli && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.harga_beli.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="harga_jual"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Harga Jual (Rp) <span className="text-rose-500">*</span>
              </label>
              <input
                id="harga_jual"
                type="number"
                min={0}
                step={100}
                disabled={isSubmitting}
                {...register('harga_jual')}
                className={cn(
                  'w-full rounded-lg border px-3.5 py-2 text-sm text-slate-900 tabular-nums transition focus:outline-none focus:ring-2',
                  errors.harga_jual
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/20'
                    : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/20'
                )}
              />
              {errors.harga_jual && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.harga_jual.message}
                </p>
              )}
            </div>
          </div>

          {/* Estimasi Margin */}
          {(hargaBeli > 0 || hargaJual > 0) && (
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
              <span className="text-slate-600">Estimasi laba per satuan:</span>
              <span
                className={cn(
                  'font-semibold tabular-nums',
                  margin > 0
                    ? 'text-emerald-700'
                    : margin < 0
                      ? 'text-rose-700'
                      : 'text-slate-700'
                )}
              >
                {margin > 0 ? '+' : ''}
                {formatRupiah(margin)}
              </span>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSubmitting
                ? 'Menyimpan...'
                : isEditMode
                  ? 'Simpan Perubahan'
                  : 'Simpan Barang'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
