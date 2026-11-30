// api/auth/register.ts
import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'crypto';
import { getDb, ensureSchema } from '../_lib/db.js';
import { setSessionCookie, hashToken } from '../_lib/session.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { callsign, passcode } = req.body || {};
  if (!callsign || typeof callsign !== 'string' || callsign.trim().length < 3) {
    return res.status(400).json({ error: 'Callsign must be at least 3 characters' });
  }
  if (!passcode || typeof passcode !== 'string' || passcode.length < 4) {
    return res.status(400).json({ error: 'Passcode must be at least 4 characters' });
  }

  const cleanCallsign = callsign.trim().toUpperCase();

  try {
    const sql = getDb();
    await ensureSchema(sql);

    // Check unique callsign
    const existing = await sql`SELECT id FROM profiles WHERE callsign = ${cleanCallsign} LIMIT 1`;
    if (existing.length > 0) {
      return res.status(409).json({ error: 'Callsign is already registered' });
    }

    const profileId = `prof_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const salt = crypto.randomBytes(16).toString('hex');
    const passcodeHash = crypto.scryptSync(passcode, salt, 32).toString('hex');

    await sql`
      INSERT INTO profiles (id, callsign, passcode_hash, passcode_salt, role, created_at, last_login_at)
      VALUES (${profileId}, ${cleanCallsign}, ${passcodeHash}, ${salt}, 'specialist', NOW(), NOW())
    `;

    // Create session
    const sessionToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(sessionToken);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    await sql`
      INSERT INTO sessions (id, profile_id, token_hash, expires_at, created_at)
      VALUES (${`sess_${crypto.randomBytes(8).toString('hex')}`}, ${profileId}, ${tokenHash}, ${expiresAt}, NOW())
    `;

    // Initialize operator state
    await sql`
      INSERT INTO operator_state (profile_id, progress_json, stats_json, rig_json, skill_tree_json, campaign_json, it_admin_json, dojo_json, notes_text, ui_layout_json)
      VALUES (${profileId}, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, '', '{}'::jsonb)
      ON CONFLICT (profile_id) DO NOTHING
    `;

    setSessionCookie(res, sessionToken);

    return res.status(201).json({
      profile: {
        id: profileId,
        callsign: cleanCallsign,
        role: 'specialist',
      },
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Registration failed' });
  }
}
