import { SignJWT } from 'jose/jwt/sign';
import { jwtVerify } from 'jose/jwt/verify';
import type { SessionUser } from '@/types/auth';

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

export async function createSession(user: SessionUser): Promise<string> {
  const secretKey = getSecretKey();

  return new SignJWT({
    username: user.username,
    nama: user.nama,
    role: user.role,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(secretKey);
}

export async function verifySession(
  token: string | undefined | null
): Promise<SessionUser | null> {
  if (!token) return null;

  try {
    const secretKey = getSecretKey();
    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ['HS256'],
    });

    if (typeof payload.username !== 'string' || !payload.username) {
      return null;
    }

    return {
      username: payload.username,
      nama:
        typeof payload.nama === 'string' && payload.nama
          ? payload.nama
          : payload.username,
      role:
        typeof payload.role === 'string' && payload.role
          ? payload.role
          : 'admin',
    };
  } catch {
    return null;
  }
}
