import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/auth';
import {
  GasRequestError,
  callGasGet,
  callGasPost,
  demoCreateBarang,
  getDemoStore,
  isServerGasConfigured,
  normalizeBarangRecord,
} from '@/lib/gas-server';
import { getCurrentWibTimestamp } from '@/lib/format';
import type { Barang } from '@/types/barang';

const createBarangSchema = z.object({
  nama_barang: z.string().trim().min(2, 'Nama barang minimal 2 karakter'),
  kategori: z.string().trim().min(1, 'Kategori wajib diisi'),
  stok: z.coerce.number().int().min(0, 'Stok minimal 0'),
  satuan: z.string().trim().min(1, 'Satuan wajib diisi'),
  harga_beli: z.coerce.number().min(0, 'Harga beli minimal 0').default(0),
  harga_jual: z.coerce.number().min(0, 'Harga jual minimal 0'),
});

const updateBarangSchema = z.object({
  id: z.string().trim().min(1, 'ID barang wajib disertakan'),
  nama_barang: z.string().trim().min(2).optional(),
  kategori: z.string().trim().min(1).optional(),
  stok: z.coerce.number().int().min(0).optional(),
  satuan: z.string().trim().min(1).optional(),
  harga_beli: z.coerce.number().min(0).optional(),
  harga_jual: z.coerce.number().min(0).optional(),
});

const deleteBarangSchema = z.object({
  id: z.string().trim().min(1, 'ID barang wajib disertakan'),
});

function unauthorizedResponse() {
  return NextResponse.json(
    { success: false, message: 'Unauthorized. Silakan login terlebih dahulu.' },
    { status: 401 }
  );
}

function missingSpreadsheetResponse() {
  return NextResponse.json(
    {
      success: false,
      message:
        'Akun ini belum terhubung ke file Spreadsheet warung (spreadsheet_id kosong).',
    },
    { status: 400 }
  );
}

function handleError(err: unknown, fallback: string) {
  if (err instanceof GasRequestError) {
    return NextResponse.json(
      { success: false, message: err.message },
      { status: err.statusCode }
    );
  }
  const message = err instanceof Error ? err.message : fallback;
  return NextResponse.json({ success: false, message }, { status: 500 });
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();

  // spreadsheet_id selalu diambil dari HTTP-only cookie sesi (bukan dari query/body)
  const spreadsheetId = session.spreadsheet_id?.trim();
  if (!spreadsheetId) {
    return NextResponse.json({
      success: true,
      data: [],
      needs_spreadsheet: true,
    });
  }

  const { searchParams } = new URL(request.url);
  const itemId = searchParams.get('id')?.trim() || '';

  try {
    if (!isServerGasConfigured()) {
      const store = getDemoStore();
      const list = store.barangBySheet[spreadsheetId] ?? [];
      if (itemId) {
        const found = list.find((item) => item.id === itemId) ?? null;
        return NextResponse.json({ success: true, data: found });
      }
      return NextResponse.json({ success: true, data: list });
    }

    const params: Record<string, string> = {
      spreadsheet_id: spreadsheetId,
    };
    if (itemId) params.id = itemId;

    const gasPayload = await callGasGet<
      Record<string, unknown>[] | Record<string, unknown> | null
    >(params);

    if (gasPayload.success === false || gasPayload.status === 'error') {
      return NextResponse.json(
        {
          success: false,
          message:
            gasPayload.message ||
            gasPayload.error ||
            'Gagal mengambil data barang dari Spreadsheet.',
        },
        { status: 502 }
      );
    }

    if (itemId) {
      const item =
        gasPayload.data && !Array.isArray(gasPayload.data)
          ? normalizeBarangRecord(gasPayload.data)
          : null;
      return NextResponse.json({ success: true, data: item });
    }

    const rawList = Array.isArray(gasPayload.data) ? gasPayload.data : [];
    const items = rawList.map(normalizeBarangRecord);

    return NextResponse.json({ success: true, data: items });
  } catch (err) {
    return handleError(err, 'Gagal mengambil data barang.');
  }
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();

  const spreadsheetId = session.spreadsheet_id?.trim();
  if (!spreadsheetId) return missingSpreadsheetResponse();

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = createBarangSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message:
            parsed.error.issues[0]?.message || 'Data barang tidak valid.',
        },
        { status: 400 }
      );
    }

    if (!isServerGasConfigured()) {
      const created = demoCreateBarang(spreadsheetId, parsed.data);
      return NextResponse.json(
        {
          success: true,
          message: 'Barang berhasil ditambahkan',
          data: created,
        },
        { status: 201 }
      );
    }

    const gasPayload = await callGasPost<Record<string, unknown>>({
      action: 'create',
      spreadsheet_id: spreadsheetId,
      ...parsed.data,
    });

    if (
      gasPayload.success === false ||
      gasPayload.status === 'error' ||
      !gasPayload.data
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            gasPayload.message ||
            gasPayload.error ||
            'Gagal menambahkan barang.',
        },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: gasPayload.message || 'Barang berhasil ditambahkan',
        data: normalizeBarangRecord(gasPayload.data),
      },
      { status: 201 }
    );
  } catch (err) {
    return handleError(err, 'Gagal menambahkan barang.');
  }
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();

  const spreadsheetId = session.spreadsheet_id?.trim();
  if (!spreadsheetId) return missingSpreadsheetResponse();

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = updateBarangSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message:
            parsed.error.issues[0]?.message || 'Data perubahan tidak valid.',
        },
        { status: 400 }
      );
    }

    if (!isServerGasConfigured()) {
      const store = getDemoStore();
      const list = store.barangBySheet[spreadsheetId] ?? [];
      const idx = list.findIndex((item) => item.id === parsed.data.id);
      if (idx === -1) {
        return NextResponse.json(
          { success: false, message: 'Barang tidak ditemukan.' },
          { status: 404 }
        );
      }

      const existing = list[idx];
      const updated: Barang = {
        ...existing,
        ...(parsed.data.nama_barang !== undefined
          ? { nama_barang: parsed.data.nama_barang }
          : {}),
        ...(parsed.data.kategori !== undefined
          ? { kategori: parsed.data.kategori }
          : {}),
        ...(parsed.data.stok !== undefined ? { stok: parsed.data.stok } : {}),
        ...(parsed.data.satuan !== undefined
          ? { satuan: parsed.data.satuan }
          : {}),
        ...(parsed.data.harga_beli !== undefined
          ? { harga_beli: parsed.data.harga_beli }
          : {}),
        ...(parsed.data.harga_jual !== undefined
          ? { harga_jual: parsed.data.harga_jual }
          : {}),
        updated_at: getCurrentWibTimestamp(),
      };

      const nextList = [...list];
      nextList[idx] = updated;
      store.barangBySheet[spreadsheetId] = nextList;

      return NextResponse.json({
        success: true,
        message: 'Barang berhasil diperbarui',
        data: updated,
      });
    }

    const gasPayload = await callGasPost<Record<string, unknown>>({
      action: 'update',
      spreadsheet_id: spreadsheetId,
      ...parsed.data,
    });

    if (
      gasPayload.success === false ||
      gasPayload.status === 'error' ||
      !gasPayload.data
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            gasPayload.message ||
            gasPayload.error ||
            'Gagal memperbarui barang.',
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      message: gasPayload.message || 'Barang berhasil diperbarui',
      data: normalizeBarangRecord(gasPayload.data),
    });
  } catch (err) {
    return handleError(err, 'Gagal memperbarui barang.');
  }
}

export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session) return unauthorizedResponse();

  const spreadsheetId = session.spreadsheet_id?.trim();
  if (!spreadsheetId) return missingSpreadsheetResponse();

  try {
    const { searchParams } = new URL(request.url);
    const queryId = searchParams.get('id')?.trim();
    const rawBody = queryId
      ? { id: queryId }
      : await request.json().catch(() => null);

    const parsed = deleteBarangSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message:
            parsed.error.issues[0]?.message || 'ID barang wajib disertakan.',
        },
        { status: 400 }
      );
    }

    const { id } = parsed.data;

    if (!isServerGasConfigured()) {
      const store = getDemoStore();
      const list = store.barangBySheet[spreadsheetId] ?? [];
      store.barangBySheet[spreadsheetId] = list.filter(
        (item) => item.id !== id
      );
      return NextResponse.json({
        success: true,
        message: 'Barang berhasil dihapus',
        data: { id },
      });
    }

    const gasPayload = await callGasPost<{ id: string }>({
      action: 'delete',
      spreadsheet_id: spreadsheetId,
      id,
    });

    if (gasPayload.success === false || gasPayload.status === 'error') {
      return NextResponse.json(
        {
          success: false,
          message:
            gasPayload.message ||
            gasPayload.error ||
            'Gagal menghapus barang.',
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      message: gasPayload.message || 'Barang berhasil dihapus',
      data: { id },
    });
  } catch (err) {
    return handleError(err, 'Gagal menghapus barang.');
  }
}
