import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// In-memory stand-in for Upstash's REST pipeline endpoint.
let db, calls, ghCalls = 0;
function ghFixture(url) {
  const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s });
  if (url.endsWith('/repos/acme/app')) return J({ full_name: 'acme/app', private: false, html_url: 'https://github.com/acme/app', default_branch: 'main' });
  if (url.includes('/repos/acme/app/contents/.github/workflows')) return J([{ name: 'ci.yml', path: '.github/workflows/ci.yml', download_url: 'https://raw.example/ci.yml' }, { name: 'README.md' }]);
  if (url.startsWith('https://raw.')) return new Response('jobs:\n  t:\n    runs-on: ubuntu-latest\n');
  if (url.includes('/actions/runs?')) return J({ workflow_runs: [{ id: 1, event: 'push', created_at: '2026-12-01T00:00:00Z' }, { id: 2, event: 'push', created_at: '2026-12-03T00:00:00Z' }] });
  if (url.includes('/jobs')) return J({ jobs: [{ name: 't', workflow_name: 'CI', labels: ['ubuntu-latest'], started_at: '2026-12-01T00:00:00Z', completed_at: '2026-12-01T00:02:00Z', conclusion: 'success', runner_name: 'secret-runner' }] });
  if (url.endsWith('/repos/acme/nowf')) return J({ full_name: 'acme/nowf', private: false, default_branch: 'main' });
  if (url.includes('/repos/acme/nowf/contents')) return J({}, 404);
  return J({}, 404);
}
function fakeUpstash() {
  db = new Map(); calls = 0;
  globalThis.fetch = async (url, init) => {
    url = String(url);
    if (url.startsWith('https://api.github.com') || url.startsWith('https://raw.')) { ghCalls++; return ghFixture(url); }
    calls++;
    assert.equal(init.headers.Authorization, 'Bearer tok');
    const cmds = JSON.parse(init.body);
    const out = cmds.map(([c, ...a]) => {
      switch (c) {
        case 'INCR': { const v = (db.get(a[0]) || 0) + 1; db.set(a[0], v); return { result: v }; }
        case 'EXPIRE': return { result: 1 };
        case 'SADD': { const s = db.get(a[0]) || new Set(); const had = s.has(a[1]); s.add(a[1]); db.set(a[0], s); return { result: had ? 0 : 1 }; }
        case 'SCARD': return { result: (db.get(a[0]) || new Set()).size };
        case 'SMEMBERS': return { result: [...(db.get(a[0]) || [])] };
        case 'HSET': { const h = {}; for (let i = 1; i < a.length; i += 2) h[a[i]] = a[i + 1]; db.set(a[0], h); return { result: 3 }; }
        case 'HGETALL': return { result: Object.entries(db.get(a[0]) || {}).flat() };
        case 'PING': return { result: 'PONG' };
        case 'GET': return { result: db.get(a[0]) ?? null };
        case 'SET': db.set(a[0], a[1]); return { result: 'OK' };
        default: return { error: 'unknown ' + c };
      }
    });
    return new Response(JSON.stringify(out), { status: 200 });
  };
}
const env = () => { process.env.KV_REST_API_URL = 'https://kv.example'; process.env.KV_REST_API_TOKEN = 'tok'; process.env.ADMIN_TOKEN = 'adm'; };
const post = (body, headers = {}) => new Request('https://getbrisq.dev/api/waitlist', {
  method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: 'https://getbrisq.dev', 'x-forwarded-for': '1.2.3.4', ...headers }, body: new URLSearchParams(body),
});

beforeEach(() => { env(); fakeUpstash(); });

const W = await import('../api/waitlist.js');
const S = await import('../api/stats.js');
const ST = await import('../api/status.js');
const X = await import('../api/waitlist-export.js');
const H = await import('../api/health.js');

test('signs up, dedupes, and counts', async () => {
  let r = await W.POST(post({ email: 'Ana@Example.com', github_org: 'acme' }));
  assert.equal(r.status, 200); assert.deepEqual(await r.json(), { ok: true, new: true });
  r = await W.POST(post({ email: 'ana@example.com' }));
  assert.equal((await r.json()).new, false);
  r = await S.GET(); const st = await r.json(); assert.equal(st.ok, true); assert.equal(st.waitlist, 1);
});

test('rejects bad email, foreign origin, and quietly drops bots', async () => {
  assert.equal((await W.POST(post({ email: 'nope' }))).status, 400);
  assert.equal((await W.POST(post({ email: 'a@b.co' }, { origin: 'https://evil.example' }))).status, 403);
  const r = await W.POST(post({ email: 'bot@x.io', website: 'spam' }));
  assert.equal(r.status, 200);
  assert.equal((await (await S.GET()).json()).waitlist, 0);
});

test('rate limits at 10 per IP per hour', async () => {
  for (let i = 0; i < 10; i++) assert.equal((await W.POST(post({ email: `u${i}@x.io` }))).status, 200);
  assert.equal((await W.POST(post({ email: 'u10@x.io' }))).status, 429);
  assert.equal((await W.POST(post({ email: 'other@x.io' }, { 'x-forwarded-for': '9.9.9.9' }))).status, 200);
});

test('accepts JSON and works from a vercel.app preview', async () => {
  const r = await W.POST(new Request('https://x.vercel.app/api/waitlist', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://brisq-abc.vercel.app' }, body: JSON.stringify({ email: 'j@x.io' }) }));
  assert.equal(r.status, 200);
});

test('without a store: 503, so the site falls back to email', async () => {
  delete process.env.KV_REST_API_URL;
  assert.equal((await W.POST(post({ email: 'a@b.co' }))).status, 503);
  assert.equal((await S.GET()).status, 503);
  const s = await (await ST.GET()).json();
  assert.equal(s.store, 'not_configured'); assert.equal(s.api, 'up');
});

test('status, health, export', async () => {
  await W.POST(post({ email: 'z@x.io', github_org: 'zed' }));
  const s = await (await ST.GET()).json();
  assert.equal(s.ok, true); assert.equal(s.store, 'up'); assert.equal(s.runners, 'private_beta');
  assert.equal((await (await H.GET()).json()).ok, true);
  assert.equal((await X.GET(new Request('https://x/api/waitlist-export'))).status, 401);
  const csv = await (await X.GET(new Request('https://x/api/waitlist-export', { headers: { authorization: 'Bearer adm' } }))).text();
  assert.match(csv, /^email,github_org,joined_at\n"z@x.io","zed","20/);
});

const RP = await import('../api/repo.js');
const repoReq = (q) => new Request('https://getbrisq.dev/api/repo?repo=' + encodeURIComponent(q), { headers: { 'x-forwarded-for': '5.5.5.5' } });

test('repo: reads workflows + runs server-side, then serves from cache', async () => {
  let r = await RP.GET(repoReq('acme/app'));
  assert.equal(r.status, 200);
  const d = await r.json();
  assert.equal(d.repo, 'acme/app'); assert.equal(d.workflows.length, 1); assert.match(d.workflows[0].text, /ubuntu-latest/);
  assert.equal(d.jobs.length, 2); assert.equal(d.jobs[0].runner_name, undefined, 'only the fields the page needs');
  assert.ok(d.perDay > 0); assert.ok(d.at);
  const before = ghCalls;
  r = await RP.GET(repoReq('acme/app'));
  assert.equal((await r.json()).cached, true); assert.equal(ghCalls, before, 'second call hits the cache');
});

test('repo: validates input and reports missing workflows', async () => {
  assert.equal((await RP.GET(repoReq('not a repo'))).status, 400);
  assert.equal((await RP.GET(repoReq('acme/../../x'))).status, 400);
  const r = await RP.GET(repoReq('acme/nowf'));
  assert.equal(r.status, 404); assert.equal((await r.json()).error, 'no_workflows');
  assert.equal((await RP.GET(repoReq('nobody/nothing'))).status, 404);
});

test('stats carries timestamps', async () => {
  await W.POST(post({ email: 'ts@x.io' }));
  const d = await (await S.GET()).json();
  assert.ok(d.at); assert.ok(d.last_signup_at);
});
