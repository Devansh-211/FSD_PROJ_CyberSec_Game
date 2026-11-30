// api/auth/logout.ts
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { clearSessionCookie, parseCookies, hashToken, unsignCookie } from '../_lib/session.js';
import { getDb } from '../_lib/db.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const cookies = parseCookies(req);
    const raw = cookies['gridshield_session'];
    if (raw) {
      const token = unsignCookie(raw);
      if (token) {
        const tokenHash = hashToken(token);
        const sql = getDb();
        await sql`DELETE FROM sessions WHERE token_hash = ${tokenHash}`;
      }
    }
  } catch {
    // Ignore cleanup errors during logout
  }

  clearSessionCookie(res);
  return res.status(200).json({ success: true });
}
