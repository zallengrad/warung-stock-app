import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  SESSION_COOKIE_NAME,
  createSession,
  getSessionCookieOptions,
  type SessionPayload,
} from '@/lib/auth';
import {
  GasRequestError,
  callGasPost,
  getDemoStore,
  isServerGasConfigured,
} from '@/lib/gas-server';
import type { UserRole } from '@/types/auth';

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username wajib diisi'),
  password: z.string().min(1, 'Password wajib diisi'),
});

interface GasLoginData {
  user_id?: string;
  username?: string;
  nama_warung?: string;
  nama?: string;
  role?: string;
  spreadsheet_id?: string;
  spreadsheet_url?: string;
}

function normalizeRole(role?: string): UserRole {
  return String(role || '').trim().toLowerCase() === 'superadmin'
    ? 'superadmin'
    : 'owner';
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message:
            parsed.error.issues[0]?.message ||
            'Username dan password wajib diisi.',
        },
        { status: 400 }
      );
    }

    const { username, password } = parsed.data;
    let authenticatedUser: SessionPayload;

    if (!isServerGasConfigured()) {
      const store = getDemoStore();
      const matched = store.users.find(
        (u) =>
          u.username.toLowerCase() === username.toLowerCase() &&
          u.status === 'aktif' &&
          u.password === password
      );

      if (!matched) {
        return NextResponse.json(
          {
            success: false,
            message: 'Username atau password salah.',
          },
          { status: 401 }
        );
      }

      authenticatedUser = {
        user_id: matched.user_id,
        username: matched.username,
        nama_warung: matched.nama_warung,
        role: matched.role,
        spreadsheet_id: matched.spreadsheet_id,
        spreadsheet_url: matched.spreadsheet_url,
      };
    } else {
      const gasPayload = await callGasPost<GasLoginData>({
        action: 'login',
        username,
        password,
      });

      const isSuccess =
        gasPayload.success === true || gasPayload.status === 'success';

      if (!isSuccess || !gasPayload.data) {
        const gasMsg = gasPayload.message || '';
        const isOutdatedScript = gasMsg
          .toLowerCase()
          .includes('action tidak dikenali');

        return NextResponse.json(
          {
            success: false,
            message: isOutdatedScript
              ? 'Handler login belum aktif di Google Apps Script. Perbarui gas/Code.gs lalu deploy ulang sebagai New version.'
              : gasMsg || 'Username atau password salah.',
          },
          { status: isOutdatedScript ? 502 : 401 }
        );
      }

      const d = gasPayload.data;
      const cleanUsername = String(d.username || username).trim();
      const spreadsheetId = String(d.spreadsheet_id || '').trim();
      const spreadsheetUrl = String(d.spreadsheet_url || '').trim();

      authenticatedUser = {
        user_id: String(d.user_id || `USR-${cleanUsername}`).trim(),
        username: cleanUsername,
        nama_warung: String(
          d.nama_warung || d.nama || cleanUsername
        ).trim(),
        role: normalizeRole(d.role),
        spreadsheet_id: spreadsheetId,
        spreadsheet_url:
          spreadsheetUrl ||
          (spreadsheetId
            ? `https://docs.google.com/spreadsheets/d/${spreadsheetId}`
            : undefined),
      };
    }

    const token = await createSession(authenticatedUser);
    const response = NextResponse.json({
      success: true,
      message: 'Login berhasil',
      data: authenticatedUser,
    });

    response.cookies.set(
      SESSION_COOKIE_NAME,
      token,
      getSessionCookieOptions()
    );

    return response;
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
        : 'Terjadi kesalahan saat memproses login.';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
