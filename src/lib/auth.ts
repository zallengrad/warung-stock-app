import { cookies } from 'next/headers';
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE,
  createSession,
  verifySession,
} from '@/lib/session';
import type { SessionPayload, SessionUser } from '@/types/auth';

export { SESSION_COOKIE_NAME, SESSION_MAX_AGE, createSession, verifySession };
export type { SessionPayload, SessionUser };

export function getSessionCookieOptions(maxAge = SESSION_MAX_AGE) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge,
  };
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySession(token);
}
