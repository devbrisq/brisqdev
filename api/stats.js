import { redis, hasStore, json } from './_lib/store.js';

/** GET /api/stats — public numbers the landing page shows. */
export async function GET() {
  if (!hasStore()) return json({ ok: false, error: 'store_not_configured' }, 503);
  const [waitlist] = await redis(['SCARD', 'wl:emails']);
  return json({ ok: true, waitlist }, 200, { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' });
}
