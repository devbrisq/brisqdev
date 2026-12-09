import { redis, hasStore, json, clientIp } from './_lib/store.js';

// GET /api/repo?repo=owner/name
// Reads a public repo's workflows and recent CI runs from GitHub on the server, so the
// Try it page isn't limited to GitHub's 60 anonymous requests per visitor, and caches
// the result for 10 minutes. Set GITHUB_TOKEN (a fine-grained token with public read
// access) in Vercel for 5,000 requests an hour.
const GH = 'https://api.github.com';
const NAME = /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/;

async function gh(path) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'brisq-try', 'X-GitHub-Api-Version': '2022-11-28' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const r = await fetch(GH + path, { headers });
  if (r.status === 404) { const e = new Error('not_found'); e.status = 404; throw e; }
  if (r.status === 403 || r.status === 429) { const e = new Error('rate_limited'); e.status = 429; throw e; }
  if (!r.ok) { const e = new Error(`github_${r.status}`); e.status = 502; throw e; }
  return r.json();
}

export async function GET(request) {
  const repo = (new URL(request.url).searchParams.get('repo') || '').trim();
  if (!NAME.test(repo)) return json({ ok: false, error: 'bad_repo' }, 400);
  const key = `repo:${repo.toLowerCase()}`;

  if (hasStore()) {
    const ipKey = `repo:rate:${clientIp(request)}:${Math.floor(Date.now() / 3.6e6)}`;
    const [hits, cached] = await redis(['INCR', ipKey], ['GET', key], ['EXPIRE', ipKey, 3700]);
    if (cached) return json({ ...JSON.parse(cached), cached: true });
    if (hits > 30) return json({ ok: false, error: 'rate_limited' }, 429);
  }

  try {
    const info = await gh(`/repos/${repo}`);
    if (info.private) return json({ ok: false, error: 'not_found' }, 404);
    let listing = [];
    try { listing = await gh(`/repos/${repo}/contents/.github/workflows?ref=${encodeURIComponent(info.default_branch)}`); }
    catch (e) { if (e.status !== 404) throw e; }
    const files = (Array.isArray(listing) ? listing : []).filter((f) => /\.ya?ml$/i.test(f.name)).slice(0, 12);
    if (!files.length) return json({ ok: false, error: 'no_workflows' }, 404);
    const workflows = await Promise.all(files.map(async (f) => {
      const r = await fetch(f.download_url);
      return { name: f.name, path: f.path, text: r.ok ? (await r.text()).slice(0, 200_000) : '' };
    }));
    const runsRes = await gh(`/repos/${repo}/actions/runs?per_page=40&status=completed`);
    const runs = (runsRes.workflow_runs || []).filter((r) => r.event !== 'dynamic');
    const sample = runs.slice(0, 10);
    const lists = await Promise.all(sample.map((r) => gh(`/repos/${repo}/actions/runs/${r.id}/jobs?per_page=100`).then((x) => x.jobs || []).catch(() => [])));
    const jobs = lists.flat().map((j) => ({ name: j.name, workflow_name: j.workflow_name, labels: j.labels, started_at: j.started_at, completed_at: j.completed_at, conclusion: j.conclusion }));
    let perDay = null;
    if (runs.length >= 2) {
      const t = runs.map((r) => Date.parse(r.created_at)).sort((a, b) => a - b);
      perDay = runs.length / Math.max((t[t.length - 1] - t[0]) / 864e5, 1);
    }
    const out = { ok: true, repo: info.full_name, private: false, url: info.html_url, workflows, runsSampled: sample.length, jobs, perDay, at: new Date().toISOString() };
    if (hasStore()) await redis(['SET', key, JSON.stringify(out), 'EX', 600]);
    return json(out);
  } catch (e) {
    return json({ ok: false, error: e.message }, e.status || 500);
  }
}
