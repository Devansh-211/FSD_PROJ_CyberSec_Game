// api/reports.ts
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
        SELECT id, operation_id, payload_json, resilience_json, created_at
        FROM reports
        WHERE profile_id = ${user.profileId}
        ORDER BY created_at DESC
        LIMIT 100
      `;

      const reports = rows.map(r => ({
        ...r.payload_json,
        id: r.id,
        operationId: r.operation_id,
        resilience: r.resilience_json,
        createdAt: r.created_at,
      }));

      return res.status(200).json({ reports });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to fetch reports' });
    }
  }

  if (req.method === 'POST') {
    try {
      const report = req.body;
      if (!report || !report.id || !report.operationId) {
        return res.status(400).json({ error: 'Valid report payload required' });
      }

      await sql`
        INSERT INTO reports (id, profile_id, operation_id, payload_json, resilience_json, created_at)
        VALUES (
          ${report.id},
          ${user.profileId},
          ${report.operationId},
          ${JSON.stringify(report)},
          ${report.resilience ? JSON.stringify(report.resilience) : null},
          ${report.timestamp ? new Date(report.timestamp).toISOString() : new Date().toISOString()}
        )
        ON CONFLICT (id) DO UPDATE SET
          payload_json = ${JSON.stringify(report)},
          resilience_json = ${report.resilience ? JSON.stringify(report.resilience) : null};
      `;

      return res.status(201).json({ success: true, id: report.id });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to save report' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
