import { redis, hasStore, json, clientIp } from './_lib/store.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SAME_SITE = /^https:\/\/(www\.)?getbrisq\.dev$|^https:\/\/[a-z0-9-]+\.vercel\.app$|^http:\/\/localhost(:\d+)?$/;

async function readForm(request) {
  const type = request.headers.get('content-type') || '';
  if (type.includes('application/json')) return await request.json();
  return Object.fromEntries(new URLSearchParams(await request.text()));
}

/** POST /api/waitlist — email (required), github_org (optional), website (honeypot). */
export async function POST(request) {
  const origin = request.headers.get('origin');
  if (origin && !SAME_SITE.test(origin)) return json({ ok: false, error: 'origin' }, 403);
  if (!hasStore()) return json({ ok: false, error: 'store_not_configured' }, 503);

  let form;
  try { form = await readForm(request); } catch { return json({ ok: false, error: 'bad_request' }, 400); }
  if (form.website) return json({ ok: true }); // bots fill every field

  const email = String(form.email || '').trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 254) return json({ ok: false, error: 'invalid_email' }, 400);
  const org = String(form.github_org || form.org || '').trim().slice(0, 100);

  // 10 sign-ups per IP per hour
  const ipKey = `wl:rate:${clientIp(request)}:${Math.floor(Date.now() / 3.6e6)}`;
  const [hits] = await redis(['INCR', ipKey], ['EXPIRE', ipKey, 3700]);
  if (hits > 10) return json({ ok: false, error: 'rate_limited' }, 429);

  const [added] = await redis(
    ['SADD', 'wl:emails', email],
    ['HSET', `wl:entry:${email}`, 'email', email, 'org', org, 'at', new Date().toISOString()],
    ['SET', 'wl:last', new Date().toISOString()],
  );
  return json({ ok: true, new: added === 1 });
}

export function GET() {
  return json({ ok: false, error: 'use POST' }, 405, { Allow: 'POST' });
}
