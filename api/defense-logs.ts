// api/defense-logs.ts
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { authenticateRequest } from './_lib/session.js';
import { getDb, ensureSchema } from './_lib/db.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const user = await authenticateRequest(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthenticated' });
  }

  const sql = getDb();
  await ensureSchema(sql);

  if (req.method === 'GET') {
    try {
      const rows = await sql`
        SELECT id, scenario_id, payload_json, resilience_json, created_at
        FROM defense_logs
        WHERE profile_id = ${user.profileId}
        ORDER BY created_at DESC
        LIMIT 100
      `;

      const logs = rows.map(d => ({
        ...d.payload_json,
        id: d.id,
        scenarioId: d.scenario_id,
        resilience: d.resilience_json,
        createdAt: d.created_at,
      }));

      return res.status(200).json({ logs });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to fetch defense logs' });
    }
  }

  if (req.method === 'POST') {
    try {
      const log = req.body;
      if (!log || !log.id || !log.scenarioId) {
        return res.status(400).json({ error: 'Valid defense log payload required' });
      }

      await sql`
        INSERT INTO defense_logs (id, profile_id, scenario_id, payload_json, resilience_json, created_at)
        VALUES (
          ${log.id},
          ${user.profileId},
          ${log.scenarioId},
          ${JSON.stringify(log)},
          ${log.resilience ? JSON.stringify(log.resilience) : null},
          ${log.timestamp ? new Date(log.timestamp).toISOString() : new Date().toISOString()}
        )
        ON CONFLICT (id) DO UPDATE SET
          payload_json = ${JSON.stringify(log)},
          resilience_json = ${log.resilience ? JSON.stringify(log.resilience) : null};
      `;

      return res.status(201).json({ success: true, id: log.id });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to save defense log' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
