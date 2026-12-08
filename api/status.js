import { redis, hasStore, json } from './_lib/store.js';

/**
 * GET /api/status — what is actually running right now.
 * Runners aren't public yet; once the brisq-runner control plane is up, set
 * RUNNER_STATUS_URL (e.g. https://api.getbrisq.dev/status.json) and its numbers are passed through.
 */
export async function GET() {
  const out = { ok: true, site: 'up', api: 'up', store: hasStore() ? 'up' : 'not_configured', runners: 'private_beta', at: new Date().toISOString() };
  if (hasStore()) {
    try { await redis(['PING']); } catch { out.store = 'down'; out.ok = false; }
  }
  const src = process.env.RUNNER_STATUS_URL;
  if (src) {
    try {
      const c = new AbortController(); setTimeout(() => c.abort(), 2500);
      const r = await fetch(src, { signal: c.signal });
      if (r.ok) { out.runners = 'live'; out.runner = await r.json(); }
    } catch { out.runners = 'unreachable'; }
  }
  return json(out, 200, { 'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=60' });
}
