// api/_lib/session.ts
import crypto from 'crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getDb } from './db.js';

const COOKIE_NAME = 'gridshield_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export function getSessionSecret(): string {
  return process.env.SESSION_SECRET || 'gridshield-dev-local-secret-do-not-use-in-production-min32chars';
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function signCookie(value: string): string {
  const secret = getSessionSecret();
  const signature = crypto.createHmac('sha256', secret).update(value).digest('base64url');
  return `${value}.${signature}`;
}

export function unsignCookie(cookieValue: string): string | null {
  const lastDot = cookieValue.lastIndexOf('.');
  if (lastDot === -1) return null;
  const raw = cookieValue.slice(0, lastDot);
  const signature = cookieValue.slice(lastDot + 1);
  const secret = getSessionSecret();
  const expectedSig = crypto.createHmac('sha256', secret).update(raw).digest('base64url');
  if (crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig))) {
    return raw;
  }
  return null;
}

export function setSessionCookie(res: VercelResponse, token: string) {
  const signed = signCookie(token);
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  const isSecure = process.env.NODE_ENV === 'production';
  const cookie = `${COOKIE_NAME}=${signed}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAge}${isSecure ? '; Secure' : ''}`;
  res.setHeader('Set-Cookie', cookie);
}

export function clearSessionCookie(res: VercelResponse) {
  const isSecure = process.env.NODE_ENV === 'production';
  const cookie = `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${isSecure ? '; Secure' : ''}`;
  res.setHeader('Set-Cookie', cookie);
}

export function parseCookies(req: VercelRequest): Record<string, string> {
  const list: Record<string, string> = {};
  const rc = req.headers.cookie;
  if (!rc) return list;

  rc.split(';').forEach(cookie => {
    const parts = cookie.split('=');
    const key = parts.shift()?.trim();
    if (key) {
      list[key] = decodeURI(parts.join('='));
    }
  });

  return list;
}

export interface AuthenticatedUser {
  profileId: string;
  callsign: string;
  role: string;
}

export async function authenticateRequest(req: VercelRequest): Promise<AuthenticatedUser | null> {
  const cookies = parseCookies(req);
  const rawCookie = cookies[COOKIE_NAME];
  if (!rawCookie) return null;

  const token = unsignCookie(rawCookie);
  if (!token) return null;

  const tokenHash = hashToken(token);
  const sql = getDb();

  const rows = await sql`
    SELECT s.profile_id, s.expires_at, p.callsign, p.role
    FROM sessions s
    JOIN profiles p ON s.profile_id = p.id
    WHERE s.token_hash = ${tokenHash}
    LIMIT 1
  `;

  if (!rows || rows.length === 0) return null;

  const session = rows[0];
  if (new Date(session.expires_at) < new Date()) {
    return null;
  }

  return {
    profileId: session.profile_id,
    callsign: session.callsign,
    role: session.role || 'specialist',
  };
}
