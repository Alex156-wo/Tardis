import type { IncomingMessage, ServerResponse } from 'node:http';
// Legacy text proxy removed. Voice sessions now use /api/live-token.
export default function handler(_req: IncomingMessage, res: ServerResponse) {
  res.statusCode = 410;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify({ error: 'Legacy endpoint retired.' }));
}
