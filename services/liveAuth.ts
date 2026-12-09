export async function requestLiveToken(secret: string): Promise<{ token: string; model: string }> {
  const response = await fetch('/api/live-token', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + secret },
    cache: 'no-store',
    credentials: 'same-origin',
    signal: AbortSignal.timeout(20000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Token endpoint unavailable. Run the project with its server, not as a static-only website.');
  if (typeof data.token !== 'string' || !data.token || typeof data.model !== 'string' || !data.model) throw new Error('Invalid Live token response.');
  return { token: data.token, model: data.model };
}
