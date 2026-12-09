import { timingSafeEqual, createHash } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI, Modality } from '@google/genai';

const digest = (s: string) => createHash('sha256').update(s).digest();
const equal = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, private');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const reply = (status: number, value: object) => { res.statusCode = status; res.end(JSON.stringify(value)); };
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return reply(405, { error: 'POST required' }); }
  // No CORS. Reject cross-site browser requests; the secret remains mandatory even for same-origin requests.
  if (req.headers['sec-fetch-site'] === 'cross-site') return reply(403, { error: 'Cross-site request denied' });
  const key = process.env.GEMINI_API_KEY?.trim();
  const secret = process.env.TARDIS_ACCESS_TOKEN?.trim();
  if (!key || !secret || secret.length < 32) return reply(503, { error: 'Set GEMINI_API_KEY and a random TARDIS_ACCESS_TOKEN (at least 32 characters) in your own server environment.' });
  const supplied = req.headers.authorization;
  if (typeof supplied !== 'string' || supplied.length > 1024 || !equal(supplied, 'Bearer ' + secret)) return reply(401, { error: 'Incorrect personal access secret.' });
  const model = process.env.GEMINI_LIVE_MODEL?.trim() || 'gemini-4-live';
  try {
    const client = new GoogleGenAI({ apiKey: key, httpOptions: { apiVersion: 'v1beta' } });
    const now = Date.now();
    const token = await client.authTokens.create({ config: {
      uses: 1,
      expireTime: new Date(now + 10 * 60_000).toISOString(),
      newSessionExpireTime: new Date(now + 60_000).toISOString(),
      liveConnectConstraints: { model, config: { responseModalities: [Modality.AUDIO] } }
    } });
    if (!token.name) return reply(502, { error: 'Gemini returned no Live token.' });
    return reply(200, { token: token.name, model });
  } catch {
    // Never log or return provider credentials, request headers or upstream error details.
    return reply(502, { error: 'Gemini token request failed. Check your own API key, project billing, model access and supported region.' });
  }
}
