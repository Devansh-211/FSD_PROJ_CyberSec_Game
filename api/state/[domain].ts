// api/state/[domain].ts
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { authenticateRequest } from '../_lib/session.js';
import { getDb, ensureSchema } from '../_lib/db.js';

const VALID_DOMAINS = [
  'progress',
  'stats',
  'rig',
  'skillTree',
  'campaign',
  'itAdmin',
  'dojo',
  'notes',
  'uiLayout',
  'runState',
];

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const { domain } = req.query;
  const domainKey = Array.isArray(domain) ? domain[0] : domain;

  if (!domainKey || !VALID_DOMAINS.includes(domainKey)) {
    return res.status(400).json({ error: `Invalid state domain: ${domainKey}` });
  }

  const user = await authenticateRequest(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthenticated' });
  }

  const sql = getDb();
  await ensureSchema(sql);

  if (req.method === 'GET') {
    try {
      if (domainKey === 'runState') {
        const rows = await sql`
          SELECT operation_id, seed, state_json, updated_at
          FROM active_run_state
          WHERE profile_id = ${user.profileId}
          LIMIT 1
        `;
        if (rows.length === 0) return res.status(200).json({ data: null });
        return res.status(200).json({
          data: {
            operationId: rows[0].operation_id,
            seed: rows[0].seed,
            state: rows[0].state_json,
            updatedAt: rows[0].updated_at,
          },
        });
      }

      const rows = await sql`
        SELECT progress_json, stats_json, rig_json, skill_tree_json, campaign_json, it_admin_json, dojo_json, notes_text, ui_layout_json
        FROM operator_state
        WHERE profile_id = ${user.profileId}
        LIMIT 1
      `;

      if (rows.length === 0) return res.status(200).json({ data: null });
      const record = rows[0];

      const mapping: Record<string, any> = {
        progress: record.progress_json,
        stats: record.stats_json,
        rig: record.rig_json,
        skillTree: record.skill_tree_json,
        campaign: record.campaign_json,
        itAdmin: record.it_admin_json,
        dojo: record.dojo_json,
        notes: record.notes_text,
        uiLayout: record.ui_layout_json,
      };

      return res.status(200).json({ data: mapping[domainKey] ?? null });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to fetch domain state' });
    }
  }

  if (req.method === 'PUT' || req.method === 'POST') {
    try {
      const payload = req.body;

      if (domainKey === 'runState') {
        if (!payload) {
          await sql`DELETE FROM active_run_state WHERE profile_id = ${user.profileId}`;
        } else {
          await sql`
            INSERT INTO active_run_state (profile_id, operation_id, seed, state_json, updated_at)
            VALUES (${user.profileId}, ${payload.operationId}, ${payload.seed || ''}, ${JSON.stringify(payload.state || {})}, NOW())
            ON CONFLICT (profile_id) DO UPDATE SET
              operation_id = ${payload.operationId},
              seed = ${payload.seed || ''},
              state_json = ${JSON.stringify(payload.state || {})},
              updated_at = NOW();
          `;
        }
        return res.status(200).json({ success: true });
      }

      // Ensure base row exists
      await sql`
        INSERT INTO operator_state (profile_id)
        VALUES (${user.profileId})
        ON CONFLICT (profile_id) DO NOTHING
      `;

      if (domainKey === 'progress') {
        await sql`UPDATE operator_state SET progress_json = ${JSON.stringify(payload)}, updated_at = NOW() WHERE profile_id = ${user.profileId}`;
      } else if (domainKey === 'stats') {
        await sql`UPDATE operator_state SET stats_json = ${JSON.stringify(payload)}, updated_at = NOW() WHERE profile_id = ${user.profileId}`;
      } else if (domainKey === 'rig') {
        await sql`UPDATE operator_state SET rig_json = ${JSON.stringify(payload)}, updated_at = NOW() WHERE profile_id = ${user.profileId}`;
      } else if (domainKey === 'skillTree') {
        await sql`UPDATE operator_state SET skill_tree_json = ${JSON.stringify(payload)}, updated_at = NOW() WHERE profile_id = ${user.profileId}`;
      } else if (domainKey === 'campaign') {
        await sql`UPDATE operator_state SET campaign_json = ${JSON.stringify(payload)}, updated_at = NOW() WHERE profile_id = ${user.profileId}`;
      } else if (domainKey === 'itAdmin') {
        await sql`UPDATE operator_state SET it_admin_json = ${JSON.stringify(payload)}, updated_at = NOW() WHERE profile_id = ${user.profileId}`;
      } else if (domainKey === 'dojo') {
        await sql`UPDATE operator_state SET dojo_json = ${JSON.stringify(payload)}, updated_at = NOW() WHERE profile_id = ${user.profileId}`;
      } else if (domainKey === 'notes') {
        await sql`UPDATE operator_state SET notes_text = ${typeof payload === 'string' ? payload : (payload?.notes || '')}, updated_at = NOW() WHERE profile_id = ${user.profileId}`;
      } else if (domainKey === 'uiLayout') {
        await sql`UPDATE operator_state SET ui_layout_json = ${JSON.stringify(payload)}, updated_at = NOW() WHERE profile_id = ${user.profileId}`;
      }

      return res.status(200).json({ success: true });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to update domain state' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
