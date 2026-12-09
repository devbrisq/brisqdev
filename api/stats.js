import { redis, hasStore, json } from './_lib/store.js';

/** GET /api/stats — public numbers the landing page shows. */
export async function GET() {
  if (!hasStore()) return json({ ok: false, error: 'store_not_configured' }, 503);
  const [waitlist, last] = await redis(['SCARD', 'wl:emails'], ['GET', 'wl:last']);
  return json({ ok: true, waitlist, last_signup_at: last || null, at: new Date().toISOString() }, 200, { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' });
}
