import { SignJWT } from 'jose/jwt/sign';
import { jwtVerify } from 'jose/jwt/verify';
import type { SessionPayload, UserRole } from '@/types/auth';

export const SESSION_COOKIE_NAME = 'session_token';
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 hari

function getSecretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret || secret.length < 16) {
    throw new Error(
      'SESSION_SECRET belum dikonfigurasi (minimal 16 karakter) di environment variables.'
    );
  }
  return new TextEncoder().encode(secret);
}

function normalizeRole(value: unknown): UserRole {
  return String(value || '').trim().toLowerCase() === 'superadmin'
    ? 'superadmin'
    : 'owner';
}

export async function createSession(user: SessionPayload): Promise<string> {
  const secretKey = getSecretKey();

  return new SignJWT({
    user_id: user.user_id,
    username: user.username,
    nama_warung: user.nama_warung,
    role: user.role,
    spreadsheet_id: user.spreadsheet_id,
    spreadsheet_url: user.spreadsheet_url || '',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(secretKey);
}

export async function verifySession(
  token: string | undefined | null
): Promise<SessionPayload | null> {
  if (!token) return null;

  try {
    const secretKey = getSecretKey();
    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ['HS256'],
    });

    if (typeof payload.username !== 'string' || !payload.username) {
      return null;
    }

    const userId =
      typeof payload.user_id === 'string' && payload.user_id
        ? payload.user_id
        : `USR-${payload.username}`;

    const namaWarung =
      typeof payload.nama_warung === 'string' && payload.nama_warung
        ? payload.nama_warung
        : typeof payload.nama === 'string' && payload.nama
          ? payload.nama
          : payload.username;

    const spreadsheetId =
      typeof payload.spreadsheet_id === 'string' ? payload.spreadsheet_id : '';

    const spreadsheetUrl =
      typeof payload.spreadsheet_url === 'string' && payload.spreadsheet_url
        ? payload.spreadsheet_url
        : undefined;

    return {
      user_id: userId,
      username: payload.username,
      nama_warung: namaWarung,
      role: normalizeRole(payload.role),
      spreadsheet_id: spreadsheetId,
      spreadsheet_url: spreadsheetUrl,
    };
  } catch {
    return null;
  }
}
