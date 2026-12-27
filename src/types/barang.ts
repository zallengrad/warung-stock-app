export interface Barang {
  id: string;
  nama_barang: string;
  kategori: string;
  stok: number;
  satuan: string;
  harga_beli: number;
  harga_jual: number;
  updated_at: string;
}

export type BarangInput = Omit<Barang, 'id' | 'updated_at'>;

export type BarangUpdateInput = Partial<BarangInput> & {
  id: string;
};

export type StatusStok = 'tersedia' | 'menipis' | 'habis';

export type FilterStatusStok = 'semua' | StatusStok;

export interface ApiResponse<T> {
  status?: 'success' | 'error';
  success?: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export type DataSourceMode = 'gas' | 'demo';

export const KATEGORI_DEFAULT = [
  'Sembako',
  'Minuman',
  'Makanan Ringan',
  'ATK',
  'Kebutuhan Rumah',
  'Lainnya',
] as const;

export const SATUAN_DEFAULT = [
  'pcs',
  'kg',
  'sak',
  'dus',
  'botol',
  'pack',
  'liter',
  'tabung',
] as const;
