// api/auth/login.ts
import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'crypto';
import { getDb, ensureSchema } from '../_lib/db.js';
import { setSessionCookie, hashToken } from '../_lib/session.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { callsign, passcode } = req.body || {};
  if (!callsign || !passcode) {
    return res.status(400).json({ error: 'Callsign and passcode required' });
  }

  const cleanCallsign = callsign.trim().toUpperCase();

  try {
    const sql = getDb();
    await ensureSchema(sql);

    const rows = await sql`
      SELECT id, callsign, passcode_hash, passcode_salt, role
      FROM profiles
      WHERE callsign = ${cleanCallsign}
      LIMIT 1
    `;

    if (!rows || rows.length === 0) {
      return res.status(401).json({ error: 'Invalid operator credentials' });
    }

    const profile = rows[0];
    const candidateHash = crypto.scryptSync(passcode, profile.passcode_salt, 32).toString('hex');

    if (candidateHash !== profile.passcode_hash) {
      return res.status(401).json({ error: 'Invalid operator credentials' });
    }

    // Update last login
    await sql`UPDATE profiles SET last_login_at = NOW() WHERE id = ${profile.id}`;

    // Create session
    const sessionToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(sessionToken);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    await sql`
      INSERT INTO sessions (id, profile_id, token_hash, expires_at, created_at)
      VALUES (${`sess_${crypto.randomBytes(8).toString('hex')}`}, ${profile.id}, ${tokenHash}, ${expiresAt}, NOW())
    `;

    setSessionCookie(res, sessionToken);

    return res.status(200).json({
      profile: {
        id: profile.id,
        callsign: profile.callsign,
        role: profile.role || 'specialist',
      },
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Login failed' });
  }
}
