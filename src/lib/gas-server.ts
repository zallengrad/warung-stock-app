import type { Barang } from '@/types/barang';
import type { WarungAccount } from '@/types/auth';
import { getCurrentWibTimestamp } from '@/lib/format';

export function getConfiguredGasUrl(): string | null {
  const url = (
    process.env.GAS_URL ||
    process.env.NEXT_PUBLIC_GAS_URL ||
    ''
  ).trim();

  if (
    url &&
    (url.startsWith('https://') || url.startsWith('http://')) &&
    !url.includes('YOUR_SCRIPT_ID')
  ) {
    return url;
  }

  return null;
}

export function isServerGasConfigured(): boolean {
  return Boolean(getConfiguredGasUrl());
}

export interface GasEnvelope<T> {
  success?: boolean;
  status?: 'success' | 'error';
  message?: string;
  error?: string;
  data?: T;
}

export function normalizeBarangRecord(raw: Record<string, unknown>): Barang {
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

export class GasRequestError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 502) {
    super(message);
    this.name = 'GasRequestError';
    this.statusCode = statusCode;
  }
}

async function parseGasJson<T>(response: Response): Promise<GasEnvelope<T>> {
  const text = await response.text();
  if (!response.ok) {
    throw new GasRequestError(
      `Gagal menghubungi Google Apps Script (HTTP ${response.status}).`,
      502
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new GasRequestError(
      'Respon dari Google Apps Script bukan JSON valid. Pastikan Web App di-deploy dengan akses "Anyone".',
      502
    );
  }

  if (Array.isArray(parsed)) {
    return { success: true, status: 'success', data: parsed as T };
  }

  return parsed as GasEnvelope<T>;
}

export async function callGasGet<T>(
  params: Record<string, string>
): Promise<GasEnvelope<T>> {
  const gasUrl = getConfiguredGasUrl();
  if (!gasUrl) {
    throw new GasRequestError('GAS_URL belum dikonfigurasi.', 500);
  }

  const url = new URL(gasUrl);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      url.searchParams.set(key, value);
    }
  }

  const response = await fetch(url.toString(), {
    method: 'GET',
    redirect: 'follow',
    cache: 'no-store',
  });

  return parseGasJson<T>(response);
}

export async function callGasPost<T>(
  payload: Record<string, unknown>
): Promise<GasEnvelope<T>> {
  const gasUrl = getConfiguredGasUrl();
  if (!gasUrl) {
    throw new GasRequestError('GAS_URL belum dikonfigurasi.', 500);
  }

  const response = await fetch(gasUrl, {
    method: 'POST',
    redirect: 'follow',
    cache: 'no-store',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
  });

  return parseGasJson<T>(response);
}

/* ============================================================================
 * Multi-tenant in-memory Demo Store (hanya dipakai jika GAS_URL belum diisi)
 * ========================================================================== */

interface DemoUserRecord extends WarungAccount {
  password: string;
}

interface DemoGlobalStore {
  users: DemoUserRecord[];
  barangBySheet: Record<string, Barang[]>;
}

function createInitialDemoStore(): DemoGlobalStore {
  return {
    users: [
      {
        user_id: 'USR-DEMO-ADMIN',
        username: 'superadmin',
        password: 'admin123',
        nama_warung: 'Superadmin Warung Wage',
        role: 'superadmin',
        spreadsheet_id: 'DEMO-SHEET-WAGE',
        spreadsheet_url: '',
        owner_email: 'admin@warungwage.local',
        status: 'aktif',
      },
      {
        user_id: 'USR-DEMO-WAGE',
        username: 'warung_wage',
        password: 'rahasia123',
        nama_warung: 'Warung Wage',
        role: 'owner',
        spreadsheet_id: 'DEMO-SHEET-WAGE',
        spreadsheet_url: '',
        owner_email: 'wage@warungwage.local',
        status: 'aktif',
      },
    ],
    barangBySheet: {
      'DEMO-SHEET-WAGE': [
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
      ],
    },
  };
}

const globalForDemo = globalThis as unknown as {
  __warungWageDemoStore?: DemoGlobalStore;
};

export function getDemoStore(): DemoGlobalStore {
  if (!globalForDemo.__warungWageDemoStore) {
    globalForDemo.__warungWageDemoStore = createInitialDemoStore();
  }
  return globalForDemo.__warungWageDemoStore;
}

export function demoCreateBarang(
  spreadsheetId: string,
  input: Omit<Barang, 'id' | 'updated_at'>
): Barang {
  const store = getDemoStore();
  const list = store.barangBySheet[spreadsheetId] ?? [];
  const item: Barang = {
    id: `BRG-${Date.now()}`,
    nama_barang: input.nama_barang.trim(),
    kategori: input.kategori.trim() || 'Lainnya',
    stok: Math.max(0, Number(input.stok) || 0),
    satuan: input.satuan.trim() || 'pcs',
    harga_beli: Math.max(0, Number(input.harga_beli) || 0),
    harga_jual: Math.max(0, Number(input.harga_jual) || 0),
    updated_at: getCurrentWibTimestamp(),
  };
  store.barangBySheet[spreadsheetId] = [item, ...list];
  return item;
}
