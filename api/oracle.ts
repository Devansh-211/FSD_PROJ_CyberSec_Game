// api/oracle.ts
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { authenticateRequest } from './_lib/session.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Require authentication to avoid open proxy abuse
  const user = await authenticateRequest(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server' });
  }

  const { prompt, model = 'gemini-2.5-flash', responseSchema } = req.body || {};
  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'Prompt is required' });
  }

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const body: Record<string, any> = {
      contents: [{ parts: [{ text: prompt }] }],
    };

    if (responseSchema) {
      body.generationConfig = {
        responseMimeType: 'application/json',
        responseSchema,
      };
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return res.status(response.status).json({ error: `Gemini API error: ${errorText}` });
    }

    const data = await response.json();
    const candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text;

    return res.status(200).json({
      text: candidateText || '',
      raw: data,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Gemini proxy request failed' });
  }
}
