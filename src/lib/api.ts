import type {
  Barang,
  BarangInput,
  BarangUpdateInput,
} from '@/types/barang';
import type { CreateWarungInput, WarungAccount } from '@/types/auth';

export class UnauthorizedError extends Error {
  constructor(message = 'Sesi Anda telah berakhir. Silakan login kembali.') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

export class ForbiddenError extends Error {
  constructor(message = 'Anda tidak memiliki akses untuk tindakan ini.') {
    super(message);
    this.name = 'ForbiddenError';
  }
}

interface ProxyEnvelope<T> {
  success?: boolean;
  message?: string;
  data?: T;
  needs_spreadsheet?: boolean;
}

async function parseProxyResponse<T>(
  response: Response
): Promise<ProxyEnvelope<T>> {
  const payload = (await response.json().catch(() => ({
    success: false,
    message: 'Respon server tidak valid.',
  }))) as ProxyEnvelope<T>;

  if (response.status === 401) {
    throw new UnauthorizedError(payload.message);
  }

  if (response.status === 403) {
    throw new ForbiddenError(payload.message);
  }

  if (!response.ok || payload.success === false) {
    throw new Error(
      payload.message || `Permintaan gagal (HTTP ${response.status})`
    );
  }

  return payload;
}

export interface FetchBarangResult {
  items: Barang[];
  needsSpreadsheet: boolean;
}

export async function fetchAllBarang(): Promise<FetchBarangResult> {
  const response = await fetch('/api/barang', {
    method: 'GET',
    cache: 'no-store',
  });

  const envelope = await parseProxyResponse<Barang[]>(response);
  return {
    items: Array.isArray(envelope.data) ? envelope.data : [],
    needsSpreadsheet: Boolean(envelope.needs_spreadsheet),
  };
}

export async function fetchBarangById(id: string): Promise<Barang | null> {
  const response = await fetch(`/api/barang?id=${encodeURIComponent(id)}`, {
    method: 'GET',
    cache: 'no-store',
  });

  const envelope = await parseProxyResponse<Barang | null>(response);
  return envelope.data ?? null;
}

export async function createBarang(payload: BarangInput): Promise<Barang> {
  const response = await fetch('/api/barang', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const envelope = await parseProxyResponse<Barang>(response);
  if (!envelope.data) {
    throw new Error('Server tidak mengembalikan data barang baru.');
  }
  return envelope.data;
}

export async function updateBarang(
  payload: BarangUpdateInput
): Promise<Barang> {
  const response = await fetch('/api/barang', {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const envelope = await parseProxyResponse<Barang>(response);
  if (!envelope.data) {
    throw new Error('Server tidak mengembalikan data barang yang diperbarui.');
  }
  return envelope.data;
}

export async function deleteBarang(id: string): Promise<{ id: string }> {
  const response = await fetch('/api/barang', {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ id }),
  });

  await parseProxyResponse<{ id: string }>(response);
  return { id };
}

export async function fetchWarungList(): Promise<WarungAccount[]> {
  const response = await fetch('/api/admin/warung', {
    method: 'GET',
    cache: 'no-store',
  });

  const envelope = await parseProxyResponse<WarungAccount[]>(response);
  return Array.isArray(envelope.data) ? envelope.data : [];
}

export async function createWarung(
  payload: CreateWarungInput
): Promise<WarungAccount> {
  const response = await fetch('/api/admin/warung', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const envelope = await parseProxyResponse<WarungAccount>(response);
  if (!envelope.data) {
    throw new Error('Server tidak mengembalikan data warung baru.');
  }
  return envelope.data;
}
