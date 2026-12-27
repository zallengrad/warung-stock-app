import type {
  ApiResponse,
  Barang,
  BarangInput,
  BarangUpdateInput,
  DataSourceMode,
} from '@/types/barang';
import { getCurrentWibTimestamp } from '@/lib/format';

const GAS_URL = (process.env.NEXT_PUBLIC_GAS_URL || '').trim();
const DEMO_STORAGE_KEY = 'warung_wage_demo_barang_v1';

export function isGasConfigured(): boolean {
  return Boolean(
    GAS_URL &&
      (GAS_URL.startsWith('https://') || GAS_URL.startsWith('http://')) &&
      !GAS_URL.includes('YOUR_SCRIPT_ID')
  );
}

export function getDataSourceMode(): DataSourceMode {
  return isGasConfigured() ? 'gas' : 'demo';
}

function normalizeBarang(raw: Record<string, unknown>): Barang {
  return {
    id: String(raw.id ?? ''),
    nama_barang: String(raw.nama_barang ?? ''),
    kategori: String(raw.kategori ?? 'Lainnya') || 'Lainnya',
    stok: Math.max(0, Number(raw.stok ?? 0) || 0),
    satuan: String(raw.satuan ?? 'pcs') || 'pcs',
    harga_beli: Math.max(0, Number(raw.harga_beli ?? 0) || 0),
    harga_jual: Math.max(0, Number(raw.harga_jual ?? 0) || 0),
    updated_at: String(raw.updated_at ?? ''),
  };
}

const INITIAL_DEMO_DATA: Barang[] = [
  {
    id: 'BRG-1735280001001',
    nama_barang: 'Beras Pandan Wangi 5kg',
    kategori: 'Sembako',
    stok: 14,
    satuan: 'sak',
    harga_beli: 68000,
    harga_jual: 75000,
    updated_at: '2026-12-27 08:15:00',
  },
  {
    id: 'BRG-1735280001002',
    nama_barang: 'Minyak Goreng Bimoli 1L',
    kategori: 'Sembako',
    stok: 4,
    satuan: 'pcs',
    harga_beli: 16500,
    harga_jual: 19000,
    updated_at: '2026-12-27 09:30:12',
  },
  {
    id: 'BRG-1735280001003',
    nama_barang: 'Gula Pasir Gulaku 1kg',
    kategori: 'Sembako',
    stok: 0,
    satuan: 'kg',
    harga_beli: 15500,
    harga_jual: 18000,
    updated_at: '2026-12-27 10:05:40',
  },
  {
    id: 'BRG-1735280001004',
    nama_barang: 'Indomie Goreng Original',
    kategori: 'Sembako',
    stok: 36,
    satuan: 'pcs',
    harga_beli: 2900,
    harga_jual: 3500,
    updated_at: '2026-12-27 11:20:05',
  },
  {
    id: 'BRG-1735280001005',
    nama_barang: 'Air Mineral Aqua 600ml',
    kategori: 'Minuman',
    stok: 24,
    satuan: 'botol',
    harga_beli: 2600,
    harga_jual: 4000,
    updated_at: '2026-12-27 12:10:00',
  },
  {
    id: 'BRG-1735280001006',
    nama_barang: 'Teh Pucuk Harum 350ml',
    kategori: 'Minuman',
    stok: 3,
    satuan: 'botol',
    harga_beli: 2800,
    harga_jual: 4000,
    updated_at: '2026-12-27 13:45:22',
  },
  {
    id: 'BRG-1735280001007',
    nama_barang: 'Buku Tulis Sinar Dunia 38 Lbr',
    kategori: 'ATK',
    stok: 18,
    satuan: 'pcs',
    harga_beli: 3200,
    harga_jual: 4500,
    updated_at: '2026-12-27 14:00:00',
  },
  {
    id: 'BRG-1735280001008',
    nama_barang: 'Gas LPG 3kg',
    kategori: 'Kebutuhan Rumah',
    stok: 0,
    satuan: 'tabung',
    harga_beli: 18000,
    harga_jual: 22000,
    updated_at: '2026-12-27 15:10:30',
  },
];

function readDemoStore(): Barang[] {
  if (typeof window === 'undefined') return INITIAL_DEMO_DATA;
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(
        DEMO_STORAGE_KEY,
        JSON.stringify(INITIAL_DEMO_DATA)
      );
      return INITIAL_DEMO_DATA;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map((item) =>
        normalizeBarang(item as Record<string, unknown>)
      );
    }
    return INITIAL_DEMO_DATA;
  } catch {
    return INITIAL_DEMO_DATA;
  }
}

function writeDemoStore(items: Barang[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors in demo mode
  }
}

export function resetDemoData(): Barang[] {
  writeDemoStore(INITIAL_DEMO_DATA);
  return [...INITIAL_DEMO_DATA];
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function parseGasResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  if (!response.ok) {
    throw new Error(
      `Gagal menghubungi Google Apps Script (HTTP ${response.status})`
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(
      'Respon dari Google Apps Script bukan JSON yang valid. Pastikan Web App sudah di-deploy dengan akses "Anyone".'
    );
  }

  if (Array.isArray(parsed)) {
    return parsed as T;
  }

  const envelope = parsed as ApiResponse<T>;
  if (envelope.status === 'error' || envelope.success === false) {
    throw new Error(
      envelope.message || envelope.error || 'Terjadi kesalahan pada server GAS'
    );
  }

  if (envelope.data !== undefined) {
    return envelope.data;
  }

  return parsed as T;
}

export async function fetchAllBarang(): Promise<Barang[]> {
  if (!isGasConfigured()) {
    await delay(250);
    return readDemoStore();
  }

  const response = await fetch(GAS_URL, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
  });

  const rawList = await parseGasResponse<Record<string, unknown>[]>(response);
  if (!Array.isArray(rawList)) {
    return [];
  }
  return rawList.map(normalizeBarang);
}

export async function fetchBarangById(id: string): Promise<Barang | null> {
  if (!isGasConfigured()) {
    await delay(150);
    const items = readDemoStore();
    return items.find((item) => item.id === id) ?? null;
  }

  const url = `${GAS_URL}${GAS_URL.includes('?') ? '&' : '?'}id=${encodeURIComponent(id)}`;
  const response = await fetch(url, {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
  });

  const rawItem = await parseGasResponse<Record<string, unknown> | null>(
    response
  );
  return rawItem ? normalizeBarang(rawItem) : null;
}

export async function createBarang(payload: BarangInput): Promise<Barang> {
  if (!isGasConfigured()) {
    await delay(300);
    const items = readDemoStore();
    const newItem: Barang = {
      id: `BRG-${Date.now()}`,
      nama_barang: payload.nama_barang.trim(),
      kategori: payload.kategori.trim() || 'Lainnya',
      stok: Math.max(0, Number(payload.stok) || 0),
      satuan: payload.satuan.trim() || 'pcs',
      harga_beli: Math.max(0, Number(payload.harga_beli) || 0),
      harga_jual: Math.max(0, Number(payload.harga_jual) || 0),
      updated_at: getCurrentWibTimestamp(),
    };
    writeDemoStore([newItem, ...items]);
    return newItem;
  }

  const response = await fetch(GAS_URL, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      action: 'create',
      ...payload,
    }),
  });

  const rawItem = await parseGasResponse<Record<string, unknown>>(response);
  return normalizeBarang(rawItem);
}

export async function updateBarang(
  payload: BarangUpdateInput
): Promise<Barang> {
  if (!isGasConfigured()) {
    await delay(200);
    const items = readDemoStore();
    const index = items.findIndex((item) => item.id === payload.id);
    if (index === -1) {
      throw new Error('Barang tidak ditemukan');
    }

    const existing = items[index];
    const updatedItem: Barang = {
      ...existing,
      ...(payload.nama_barang !== undefined
        ? { nama_barang: payload.nama_barang.trim() }
        : {}),
      ...(payload.kategori !== undefined
        ? { kategori: payload.kategori.trim() || 'Lainnya' }
        : {}),
      ...(payload.stok !== undefined
        ? { stok: Math.max(0, Number(payload.stok) || 0) }
        : {}),
      ...(payload.satuan !== undefined
        ? { satuan: payload.satuan.trim() || 'pcs' }
        : {}),
      ...(payload.harga_beli !== undefined
        ? { harga_beli: Math.max(0, Number(payload.harga_beli) || 0) }
        : {}),
      ...(payload.harga_jual !== undefined
        ? { harga_jual: Math.max(0, Number(payload.harga_jual) || 0) }
        : {}),
      updated_at: getCurrentWibTimestamp(),
    };

    const nextItems = [...items];
    nextItems[index] = updatedItem;
    writeDemoStore(nextItems);
    return updatedItem;
  }

  const response = await fetch(GAS_URL, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      action: 'update',
      ...payload,
    }),
  });

  const rawItem = await parseGasResponse<Record<string, unknown>>(response);
  return normalizeBarang(rawItem);
}

export async function deleteBarang(id: string): Promise<{ id: string }> {
  if (!isGasConfigured()) {
    await delay(250);
    const items = readDemoStore();
    const nextItems = items.filter((item) => item.id !== id);
    writeDemoStore(nextItems);
    return { id };
  }

  const response = await fetch(GAS_URL, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      action: 'delete',
      id,
    }),
  });

  await parseGasResponse<unknown>(response);
  return { id };
}
