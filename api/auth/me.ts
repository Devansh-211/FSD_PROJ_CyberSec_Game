// api/auth/me.ts
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { authenticateRequest } from '../_lib/session.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const user = await authenticateRequest(req);
    if (!user) {
      return res.status(401).json({ error: 'Unauthenticated' });
    }

    return res.status(200).json({
      profile: user,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Authentication check failed' });
  }
}
