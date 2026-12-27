import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/auth';
import {
  GasRequestError,
  callGasPost,
  getDemoStore,
  isServerGasConfigured,
} from '@/lib/gas-server';
import type { WarungAccount } from '@/types/auth';

const createWarungSchema = z.object({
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
      'Username hanya boleh mengandung huruf, angka, titik, garis bawah (_), atau strip (-)'
    ),
  password: z.string().min(6, 'Password wajib diisi minimal 6 karakter'),
  owner_email: z
    .string()
    .trim()
    .email('Format email pemilik tidak valid')
    .optional()
    .or(z.literal('')),
});

async function requireSuperadmin() {
  const session = await getSession();
  if (!session) {
    return {
      error: NextResponse.json(
        {
          success: false,
          message: 'Unauthorized. Silakan login terlebih dahulu.',
        },
        { status: 401 }
      ),
    };
  }

  if (session.role !== 'superadmin') {
    return {
      error: NextResponse.json(
        {
          success: false,
          message: 'Forbidden. Fitur ini hanya untuk superadmin.',
        },
        { status: 403 }
      ),
    };
  }

  return { session };
}

function getAdminSecret(): string | null {
  const secret = (process.env.ADMIN_SECRET || '').trim();
  return secret || null;
}

export async function GET() {
  const auth = await requireSuperadmin();
  if (auth.error) return auth.error;

  try {
    if (!isServerGasConfigured()) {
      const store = getDemoStore();
      const safeList: WarungAccount[] = store.users.map(
        ({ password: _ignored, ...rest }) => {
          void _ignored;
          return rest;
        }
      );
      return NextResponse.json({ success: true, data: safeList });
    }

    const adminSecret = getAdminSecret();
    if (!adminSecret) {
      return NextResponse.json(
        {
          success: false,
          message:
            'ADMIN_SECRET belum dikonfigurasi di environment variables server.',
        },
        { status: 500 }
      );
    }

    const gasPayload = await callGasPost<WarungAccount[]>({
      action: 'list_warung',
      admin_secret: adminSecret,
    });

    if (gasPayload.success === false || gasPayload.status === 'error') {
      return NextResponse.json(
        {
          success: false,
          message:
            gasPayload.message ||
            gasPayload.error ||
            'Gagal memuat daftar warung.',
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      data: Array.isArray(gasPayload.data) ? gasPayload.data : [],
    });
  } catch (err) {
    if (err instanceof GasRequestError) {
      return NextResponse.json(
        { success: false, message: err.message },
        { status: err.statusCode }
      );
    }
    const message =
      err instanceof Error ? err.message : 'Gagal memuat daftar warung.';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireSuperadmin();
  if (auth.error) return auth.error;

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = createWarungSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message:
            parsed.error.issues[0]?.message || 'Data warung tidak valid.',
        },
        { status: 400 }
      );
    }

    const { nama_warung, username, password, owner_email } = parsed.data;

    if (!isServerGasConfigured()) {
      const store = getDemoStore();
      const exists = store.users.some(
        (u) => u.username.toLowerCase() === username.toLowerCase()
      );
      if (exists) {
        return NextResponse.json(
          {
            success: false,
            message: `Username "${username}" sudah terdaftar.`,
          },
          { status: 409 }
        );
      }

      const sheetId = `DEMO-SHEET-${Date.now()}`;
      const newRecord = {
        user_id: `USR-${Date.now()}`,
        username,
        password,
        nama_warung,
        role: 'owner' as const,
        spreadsheet_id: sheetId,
        spreadsheet_url: `https://docs.google.com/spreadsheets/d/${sheetId}`,
        owner_email: owner_email || '',
        status: 'aktif',
      };

      store.users.push(newRecord);
      store.barangBySheet[sheetId] = [];

      const { password: _ignored, ...safeAccount } = newRecord;
      void _ignored;

      return NextResponse.json(
        {
          success: true,
          message: 'Warung dan spreadsheet demo berhasil dibuat.',
          data: safeAccount,
        },
        { status: 201 }
      );
    }

    const adminSecret = getAdminSecret();
    if (!adminSecret) {
      return NextResponse.json(
        {
          success: false,
          message:
            'ADMIN_SECRET belum dikonfigurasi di environment variables server.',
        },
        { status: 500 }
      );
    }

    const gasPayload = await callGasPost<WarungAccount>({
      action: 'create_warung',
      admin_secret: adminSecret,
      nama_warung,
      username,
      password,
      owner_email: owner_email || '',
    });

    if (
      gasPayload.success === false ||
      gasPayload.status === 'error' ||
      !gasPayload.data
    ) {
      const gasMessage =
        gasPayload.message ||
        gasPayload.error ||
        'Gagal membuat warung dan spreadsheet baru.';
      const isDuplicate = gasMessage.toLowerCase().includes('sudah terdaftar');
      return NextResponse.json(
        { success: false, message: gasMessage },
        { status: isDuplicate ? 409 : 502 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message:
          gasPayload.message || 'Warung dan spreadsheet berhasil dibuat.',
        data: gasPayload.data,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof GasRequestError) {
      return NextResponse.json(
        { success: false, message: err.message },
        { status: err.statusCode }
      );
    }
    const message =
      err instanceof Error
        ? err.message
        : 'Terjadi kesalahan saat membuat warung baru.';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
