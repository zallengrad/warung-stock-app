import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  SESSION_COOKIE_NAME,
  createSession,
  getSessionCookieOptions,
  type SessionUser,
} from '@/lib/auth';

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username wajib diisi'),
  password: z.string().min(1, 'Password wajib diisi'),
});

function getConfiguredGasUrl(): string | null {
  const url = (process.env.NEXT_PUBLIC_GAS_URL || '').trim();
  if (
    url &&
    (url.startsWith('https://') || url.startsWith('http://')) &&
    !url.includes('YOUR_SCRIPT_ID')
  ) {
    return url;
  }
  return null;
}

interface GasLoginResponse {
  success?: boolean;
  status?: 'success' | 'error';
  message?: string;
  data?: {
    username?: string;
    nama?: string;
    role?: string;
  };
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
    const gasUrl = getConfiguredGasUrl();

    let authenticatedUser: SessionUser | null = null;

    if (!gasUrl) {
      // Mode Demo ketika NEXT_PUBLIC_GAS_URL belum diatur
      if (username.toLowerCase() === 'admin' && password === 'admin123') {
        authenticatedUser = {
          username: 'admin',
          nama: 'Pemilik Warung',
          role: 'admin',
        };
      } else {
        return NextResponse.json(
          {
            success: false,
            message: 'Username atau password salah.',
          },
          { status: 401 }
        );
      }
    } else {
      const gasResponse = await fetch(gasUrl, {
        method: 'POST',
        redirect: 'follow',
        cache: 'no-store',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: JSON.stringify({
          action: 'login',
          username,
          password,
        }),
      });

      const responseText = await gasResponse.text();
      if (!gasResponse.ok) {
        return NextResponse.json(
          {
            success: false,
            message: `Gagal menghubungi server Google Apps Script (HTTP ${gasResponse.status}).`,
          },
          { status: 502 }
        );
      }

      let gasPayload: GasLoginResponse;
      try {
        gasPayload = JSON.parse(responseText) as GasLoginResponse;
      } catch {
        return NextResponse.json(
          {
            success: false,
            message:
              'Respon dari Google Apps Script tidak valid. Pastikan Web App di-deploy dengan akses "Anyone".',
          },
          { status: 502 }
        );
      }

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

      authenticatedUser = {
        username: String(gasPayload.data.username || username).trim(),
        nama: String(
          gasPayload.data.nama || gasPayload.data.username || username
        ).trim(),
        role: String(gasPayload.data.role || 'admin').trim() || 'admin',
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
    const message =
      err instanceof Error
        ? err.message
        : 'Terjadi kesalahan saat memproses login.';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
