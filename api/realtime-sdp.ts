import { createHash, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

type Request = IncomingMessage & { body?: unknown };
const hash = (value: string) => createHash('sha256').update(value).digest();
async function readJson(req: Request): Promise<any> {
  if (req.body !== undefined) {
    const text = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    if (Buffer.byteLength(text) > 160000) throw new Error('Too large');
    return JSON.parse(text);
  }
  let body = '';
  for await (const chunk of req) {
    body += chunk.toString();
    if (Buffer.byteLength(body) > 160000) throw new Error('Too large');
  }
  return JSON.parse(body);
}

export default async function handler(req: Request, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, private');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const reply = (status: number, value: object) => { res.statusCode = status; res.end(JSON.stringify(value)); };
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return reply(405, { error: 'POST required' }); }
  if (req.headers['sec-fetch-site'] === 'cross-site') return reply(403, { error: 'Cross-site request denied' });
  const secret = process.env.TARDIS_ACCESS_TOKEN?.trim();
  if (!secret || secret.length < 32) return reply(503, { error: 'Set a random TARDIS_ACCESS_TOKEN (at least 32 characters).' });
  const supplied = req.headers.authorization;
  if (typeof supplied !== 'string' || supplied.length > 1024 || !timingSafeEqual(hash(supplied), hash('Bearer ' + secret))) return reply(401, { error: 'Incorrect personal access secret.' });
  let body: any;
  try { body = await readJson(req); } catch { return reply(400, { error: 'Invalid or oversized request.' }); }
  const { provider, sdp, instructions, voice } = body || {};
  if (!['openai','qwen'].includes(provider) || typeof sdp !== 'string' || !sdp.startsWith('v=0') || sdp.length > 100000 || typeof instructions !== 'string' || instructions.length > 40000) return reply(400, { error: 'Invalid session request.' });
  try {
    let upstream: Response;
    if (provider === 'openai') {
      const key = process.env.OPENAI_API_KEY?.trim();
      if (!key) return reply(503, { error: 'Configure OPENAI_API_KEY in your own deployment.' });
      const allowed = ['marin','cedar','ash','ballad','coral','echo','sage','shimmer','verse','alloy'];
      const selected = allowed.includes(voice) ? voice : 'marin';
      const data = new FormData();
      data.set('sdp', sdp);
      data.set('session', JSON.stringify({
        type: 'realtime', model: process.env.OPENAI_REALTIME_MODEL?.trim() || 'gpt-realtime-2.1',
        instructions, output_modalities: ['audio'],
        audio: { input: { transcription: { model: 'gpt-4o-mini-transcribe' }, turn_detection: { type: 'server_vad' } }, output: { voice: selected } }
      }));
      upstream = await fetch('https://api.openai.com/v1/realtime/calls', {
        method: 'POST', headers: { Authorization: 'Bearer ' + key, 'OpenAI-Safety-Identifier': hash(secret).toString('hex') },
        body: data, signal: AbortSignal.timeout(25000), redirect: 'error'
      });
    } else {
      const key = process.env.DASHSCOPE_API_KEY?.trim();
      const workspace = process.env.DASHSCOPE_WORKSPACE_ID?.trim();
      if (!key || !workspace || !/^[a-z0-9-]{1,80}$/i.test(workspace)) return reply(503, { error: 'Configure DASHSCOPE_API_KEY and your Beijing DASHSCOPE_WORKSPACE_ID.' });
      const model = process.env.QWEN_REALTIME_MODEL?.trim() || 'qwen3.8-omni-flash-realtime';
      const url = 'https://' + workspace + '.cn-beijing.maas.aliyuncs.com/api/v1/webrtc/realtime?model=' + encodeURIComponent(model);
      upstream = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/sdp' }, body: sdp, signal: AbortSignal.timeout(25000), redirect: 'error' });
    }
    if (!upstream.ok) return reply(502, { error: provider + ' rejected the connection (HTTP ' + upstream.status + '). Check model, billing, region and credentials.' });
    const answer = await upstream.text();
    if (!answer.startsWith('v=0') || answer.length > 100000) return reply(502, { error: 'Invalid provider SDP answer.' });
    return reply(200, { sdp: answer });
  } catch { return reply(502, { error: 'Could not establish provider session. Check network and configuration.' }); }
}
