import type { IncomingMessage, ServerResponse } from 'node:http';

// The legacy text proxy was never used by the voice-call UI. Retire it.
export default function handler(_req: IncomingMessage, res: ServerResponse) {
  res.statusCode = 410;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify({ error: 'Legacy text proxy retired.' }));
}
