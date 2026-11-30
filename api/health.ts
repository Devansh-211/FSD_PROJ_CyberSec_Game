// api/health.ts
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getDb, ensureSchema } from './_lib/db.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const sql = getDb();
    await ensureSchema(sql);
    const result = await sql`SELECT 1 as connected`;
    return res.status(200).json({
      status: 'healthy',
      database: result[0]?.connected === 1 ? 'connected' : 'error',
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    return res.status(500).json({
      status: 'degraded',
      error: err?.message || 'Database unavailable',
    });
  }
}
