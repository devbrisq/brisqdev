import { redis, hasStore, json } from './_lib/store.js';

/** GET /api/waitlist-export with header "Authorization: Bearer $ADMIN_TOKEN" — CSV of sign-ups. */
export async function GET(request) {
  const admin = process.env.ADMIN_TOKEN;
  const given = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!admin || given !== admin) return json({ ok: false }, 401);
  if (!hasStore()) return json({ ok: false, error: 'store_not_configured' }, 503);
  const [emails] = await redis(['SMEMBERS', 'wl:emails']);
  const rows = emails.length ? await redis(...emails.map((e) => ['HGETALL', `wl:entry:${e}`])) : [];
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = rows.map((r) => {
    const o = {}; for (let i = 0; i < r.length; i += 2) o[r[i]] = r[i + 1];
    return [o.email, o.org, o.at].map(q).join(',');
  }).sort((a, b) => a.split(',')[2].localeCompare(b.split(',')[2]));
  return new Response(['email,github_org,joined_at', ...lines].join('\n') + '\n', {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="brisq-waitlist.csv"', 'Cache-Control': 'no-store' },
  });
}
