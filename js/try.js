/* brisq — "Try it" page.
   Reads a public repo's workflows and recent runs from GitHub's public API (in the
   visitor's browser), rewrites runs-on to brisq labels, and prices the same jobs. */
(() => {
'use strict';

/* ------------------------------------------------------------------ prices
   Per-minute prices in dollars. Keep in step with the pricing table in js/index.js. */
const SIZES = [2, 4, 8, 16, 32];
const PRICE = {
  brisq:      { 2: .0012, 4: .0024, 8: .0044, 16: .0088, 32: .0176 },
  github:     { 2: .006,  4: .012,  8: .022,  16: .042,  32: .082 },
  blacksmith: { 2: .004,  4: .008,  8: .016,  16: .032,  32: .064 },
  depot:      { 2: .004,  4: .008,  8: .016,  16: .032,  32: .064 },
  warpbuild:  { 2: .004,  4: .008,  8: .016,  16: .032,  32: .064 },
  namespace:  { 2: .003,  4: .006,  8: .012,  16: .024,  32: .048 },
};
const VENDOR = { github: 'GitHub', blacksmith: 'Blacksmith', depot: 'Depot', warpbuild: 'WarpBuild', namespace: 'Namespace' };
const fitSize = (v) => SIZES.find((s) => s >= v) || 32;
const brisqLabel = (v) => (fitSize(v) === 2 ? 'brisq' : `brisq-${fitSize(v)}vcpu`);

/* ------------------------------------------------------------------ labels
   Returns {to, vcpu, vendor} for a label brisq can take over, or {keep, why}. */
function mapLabel(raw) {
  const label = String(raw).trim().replace(/^['"]|['"]$/g, '');
  const L = label.toLowerCase();
  let m;
  if (!L) return { keep: true, why: 'empty' };
  if (/^brisq(-\d+vcpu)?(-max)?$/.test(L)) return { keep: true, why: 'brisq' };
  if (L.includes('${{')) return { keep: true, why: 'expr' };
  if (/^(macos|windows)/.test(L)) return { keep: true, why: 'os' };
  if (/(^|-)arm|aarch64|arm64/.test(L)) return { keep: true, why: 'arm' };
  if (L === 'self-hosted' || L === 'linux' || L === 'x64') return { keep: true, why: 'self' };
  if (/^ubuntu-(latest|\d\d\.\d\d)$/.test(L)) return { to: 'brisq', vcpu: 2, vendor: 'github' };
  if ((m = L.match(/^blacksmith(?:-(\d+)vcpu)?/))) return vendorMap('blacksmith', +(m[1] || 2));
  if ((m = L.match(/^depot-ubuntu-[\d.a-z]+?(?:-(\d+))?$/))) return vendorMap('depot', +(m[1] || 2));
  if ((m = L.match(/^warp-ubuntu-.*?(\d+)x$/))) return vendorMap('warpbuild', +m[1]);
  if ((m = L.match(/^nscloud-.*?-(\d+)x\d+$/))) return vendorMap('namespace', +m[1]);
  if (L.startsWith('namespace-profile')) return { ...vendorMap('namespace', 2), unsure: true };
  // GitHub "larger runners" are named by each org, usually with the core count in the name.
  if ((m = L.match(/(\d+)[-_ ]?(?:cores?|cpus?|vcpus?)\b/))) return { to: brisqLabel(+m[1]), vcpu: fitSize(+m[1]), vendor: 'github' };
  if (/^ubuntu/.test(L)) return { to: 'brisq', vcpu: 2, vendor: 'github' };
  return { keep: true, why: 'unknown' };
}
function vendorMap(vendor, vcpu) { return { to: brisqLabel(vcpu), vcpu: fitSize(vcpu), vendor }; }

const WHY = {
  os: (l) => `<code>${esc(l)}</code> stays: brisq runs Linux jobs only.`,
  arm: (l) => `<code>${esc(l)}</code> stays: brisq machines are x86-64 for now.`,
  self: () => `This job targets your own self-hosted runners, so it stays as is.`,
  expr: (l) => `<code>${esc(l)}</code> is set by an expression we couldn’t trace. Point it at <code>brisq</code> where it’s defined.`,
  unknown: (l) => `<code>${esc(l)}</code> isn’t a label we recognise, so it stays. If it’s an Ubuntu machine, swap it for <code>brisq</code>.`,
  group: () => `This job picks a runner group. Replace the group with <code>runs-on: brisq</code> if you want it on brisq.`,
  multi: (l) => `<code>${esc(l)}</code> lists several labels; check which machine it means and use one brisq label instead.`,
  unsure: (l) => `<code>${esc(l)}</code> is a Namespace profile; we guessed 2 vCPU. Pick a bigger brisq size if the profile is larger.`,
};

/* ------------------------------------------------------------------ YAML rewrite
   Line-based on purpose: it keeps the file exactly as written (comments, quotes,
   spacing) and only touches the runs-on values (and matrix values runs-on uses). */
const indentOf = (s) => s.match(/^\s*/)[0].length;
const stripComment = (v) => { const i = v.search(/\s#/); return i < 0 ? v : v.slice(0, i); };
const quoteLike = (orig, val) => { const q = orig.trim()[0]; return q === '"' || q === "'" ? q + val + q : val; };
const flowItems = (v) => v.trim().replace(/^\[|\]$/g, '').split(',').map((s) => s.trim()).filter(Boolean);

function convertWorkflow(text) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const out = lines.slice();
  const changes = [];  // {i, from, to, job}
  const notes = [];    // {i, html, job}
  // Find jobs and their line ranges.
  const jobs = [];
  let jobsAt = -1, jobsIndent = -1, childIndent = -1;
  lines.forEach((line, i) => {
    if (/^\s*#/.test(line) || !line.trim()) return;
    const ind = indentOf(line);
    if (jobsAt < 0) { if (/^jobs:\s*(#.*)?$/.test(line.trim()) ) { jobsAt = i; jobsIndent = ind; } return; }
    if (ind <= jobsIndent) { jobsAt = -2; return; } // left the jobs block
    if (jobsAt === -2) return;
    if (childIndent < 0) childIndent = ind;
    const m = line.match(/^\s*([A-Za-z0-9_.-]+|"[^"]+"|'[^']+'):\s*(#.*)?$/);
    if (ind === childIndent && m) jobs.push({ id: m[1].replace(/['"]/g, ''), start: i, end: lines.length });
  });
  jobs.forEach((j, k) => { if (jobs[k + 1]) j.end = jobs[k + 1].start; });
  const jobAt = (i) => jobs.find((j) => i >= j.start && i < j.end);

  const change = (i, newLine, from, to) => { out[i] = newLine; changes.push({ i, from, to, job: jobAt(i)?.id }); };
  const note = (i, html) => notes.push({ i, html, job: jobAt(i)?.id });

  // Rewrite matrix values for `runs-on: ${{ matrix.key }}` inside one job.
  function rewriteMatrix(job, key, at) {
    let did = 0;
    const kre = new RegExp(`^(\\s*(?:-\\s+)?)${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:\\s*(.*)$`);
    for (let i = job.start; i < job.end; i++) {
      const m = lines[i].match(kre);
      if (!m) continue;
      const val = stripComment(m[2]).trimEnd();
      const rest = m[2].slice(val.length);
      if (val.trim().startsWith('[')) {
        const items = flowItems(val);
        const mapped = items.map((it) => { const r = mapLabel(it); return r.to ? quoteLike(it, r.to) : it; });
        if (mapped.join() !== items.join()) { change(i, `${m[1]}${key}: [${mapped.join(', ')}]${rest}`, items.join(', '), mapped.join(', ')); did++; }
        items.forEach((it) => { const r = mapLabel(it); if (r.keep && WHY[r.why] && r.why !== 'brisq') note(i, WHY[r.why](it)); });
      } else if (val.trim()) {
        const r = mapLabel(val);
        if (r.to) { change(i, `${m[1]}${key}: ${quoteLike(val, r.to)}${rest}`, val.trim(), r.to); did++; }
        else if (r.keep && WHY[r.why] && r.why !== 'brisq') note(i, WHY[r.why](val.trim()));
      } else {
        // block list under the key
        const ind = indentOf(lines[i]);
        for (let k = i + 1; k < job.end; k++) {
          if (!lines[k].trim()) continue;
          const mm = lines[k].match(/^(\s*-\s+)(.+?)\s*$/);
          if (!mm || indentOf(lines[k]) < ind) break;
          const v = stripComment(mm[2]).trimEnd(); const r = mapLabel(v);
          if (r.to) { change(k, `${mm[1]}${quoteLike(v, r.to)}${mm[2].slice(v.length)}`, v.trim(), r.to); did++; }
          else if (r.keep && WHY[r.why] && r.why !== 'brisq') note(k, WHY[r.why](v.trim()));
        }
      }
    }
    if (!did && !notes.some((n) => n.job === job.id)) note(at, WHY.expr(`\${{ matrix.${key} }}`));
  }

  lines.forEach((line, i) => {
    const m = line.match(/^(\s*)runs-on:(\s*)(.*)$/);
    if (!m) return;
    const raw = m[3];
    const core = stripComment(raw).trimEnd();
    const val = core.trim();
    const tail = raw.slice(core.length);
    const job = jobAt(i);
    if (!val) { // block form: list of labels or a group mapping
      const items = [];
      let group = false;
      for (let k = i + 1; k < lines.length; k++) {
        if (!lines[k].trim()) continue;
        if (indentOf(lines[k]) <= indentOf(line)) break;
        const li = lines[k].match(/^\s*-\s+(.+?)\s*$/);
        if (li) items.push({ k, v: stripComment(li[1]).trim() });
        else if (/^\s*(group|labels):/.test(lines[k])) group = true;
      }
      if (group) return note(i, WHY.group());
      return handleList(i, m, items.map((x) => x.v), tail, items);
    }
    if (val.startsWith('[')) return handleList(i, m, flowItems(val), tail, null);
    const mx = val.match(/^\$\{\{\s*matrix\.([\w-]+)\s*\}\}$/);
    if (mx && job) return rewriteMatrix(job, mx[1], i);
    const r = mapLabel(val);
    if (r.to) {
      change(i, `${m[1]}runs-on:${m[2] || ' '}${quoteLike(val, r.to)}${tail}`, val, r.to);
      if (r.unsure) note(i, WHY.unsure(val));
    } else if (r.why !== 'brisq') note(i, WHY[r.why](val));
  });

  function handleList(i, m, items, tail, blockItems) {
    if (items.some((it) => /^['"]?self-hosted['"]?$/i.test(it))) return note(i, WHY.self());
    const mapped = items.map(mapLabel);
    const takers = mapped.filter((r) => r.to);
    if (takers.length === 1 && mapped.every((r) => r.to || r.why === 'brisq' || r.why === 'self')) {
      // Collapse to a single brisq label.
      change(i, `${m[1]}runs-on: ${takers[0].to}${tail}`, blockItems ? items.join(', ') : `[${items.join(', ')}]`, takers[0].to);
      if (blockItems) blockItems.forEach((b) => { out[b.k] = null; });
      return;
    }
    if (takers.length) return note(i, WHY.multi(items.join(', ')));
  }

  const result = out.filter((l) => l !== null).join('\n');
  return { lines, out, result, changes, notes, jobs: jobs.map((j) => j.id) };
}

/* ------------------------------------------------------------------ GitHub API */
const API = 'https://api.github.com';
class GhError extends Error { constructor(kind, msg) { super(msg); this.kind = kind; } }
async function gh(path) {
  let r;
  try { r = await fetch(API + path, { headers: { Accept: 'application/vnd.github+json' } }); }
  catch { throw new GhError('network', 'Couldn’t reach GitHub from this page.'); }
  if (r.status === 404) throw new GhError('notfound', 'Not found');
  if (r.status === 403 || r.status === 429) {
    const reset = +r.headers.get('x-ratelimit-reset');
    const mins = reset ? Math.max(1, Math.ceil((reset * 1000 - Date.now()) / 60000)) : null;
    throw new GhError('rate', mins ? `GitHub allows 60 lookups an hour per visitor without sign-in. Try again in about ${mins} min, or paste a workflow instead.` : 'GitHub is limiting requests right now. Try again in a bit, or paste a workflow instead.');
  }
  if (!r.ok) throw new GhError('http', `GitHub answered ${r.status}.`);
  return r.json();
}
async function text(url) {
  const r = await fetch(url);
  if (!r.ok) throw new GhError('http', `Couldn’t download ${url}`);
  return r.text();
}

function parseRepo(s) {
  s = s.trim().replace(/\.git$/, '').replace(/\/+$/, '');
  const m = s.match(/^(?:https?:\/\/)?(?:www\.)?(?:github\.com\/)?([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+)/);
  return m ? { owner: m[1], name: m[2] } : null;
}

async function loadRepo({ owner, name }, step) {
  const full = `${owner}/${name}`;
  step(0);
  // 1) brisq's own API (cached, higher GitHub limits). 2) If it isn't there, ask GitHub directly.
  try {
    const r = await fetch(`/api/repo?repo=${encodeURIComponent(full)}`, { headers: { Accept: 'application/json' } });
    if (r.ok) { const d = await r.json(); if (d.ok) { step(1); step(2); return d; } }
    else if (r.status === 404) {
      const d = await r.json().catch(() => ({}));
      if (d.error === 'no_workflows') throw new GhError('empty', `<b>${esc(full)}</b> has no GitHub Actions workflows on its default branch.`);
      if (d.error === 'not_found') throw new GhError('notfound', `We couldn’t find <b>${esc(full)}</b>. Check the spelling. If it’s private, use “Paste a workflow”.`);
    }
  } catch (e) { if (e instanceof GhError) throw e; }
  let info;
  try { info = await gh(`/repos/${full}`); }
  catch (e) { if (e.kind === 'notfound') throw new GhError('notfound', `We couldn’t find <b>${esc(full)}</b>. Check the spelling. If it’s private, use “Paste a workflow”.`); throw e; }
  let listing = [];
  try { listing = await gh(`/repos/${full}/contents/.github/workflows?ref=${encodeURIComponent(info.default_branch)}`); }
  catch (e) { if (e.kind !== 'notfound') throw e; }
  const files = (Array.isArray(listing) ? listing : []).filter((f) => /\.ya?ml$/i.test(f.name)).slice(0, 12);
  if (!files.length) throw new GhError('empty', `<b>${esc(full)}</b> has no GitHub Actions workflows on its default branch.`);
  const workflows = await Promise.all(files.map(async (f) => ({ name: f.name, path: f.path, text: await text(f.download_url) })));

  step(1);
  const runsRes = await gh(`/repos/${full}/actions/runs?per_page=40&status=completed`);
  const runs = (runsRes.workflow_runs || []).filter((r) => r.event !== 'dynamic');
  const sample = runs.slice(0, 10);
  step(2);
  const jobLists = await Promise.all(sample.map((r) => gh(`/repos/${full}/actions/runs/${r.id}/jobs?per_page=100`).then((x) => x.jobs || []).catch(() => [])));
  const jobs = jobLists.flat();
  // Runs per day, from the spread of recent runs.
  let perDay = null;
  if (runs.length >= 2) {
    const t = runs.map((r) => Date.parse(r.created_at)).sort((a, b) => a - b);
    const days = Math.max((t[t.length - 1] - t[0]) / 864e5, 1);
    perDay = runs.length / days;
  }
  return { repo: full, private: info.private, url: info.html_url, workflows, runsSampled: sample.length, jobs, perDay };
}

/* ------------------------------------------------------------------ pricing */
function priceJobs(jobs) {
  const groups = new Map();
  let sampled = 0;
  for (const j of jobs) {
    if (!j.started_at || !j.completed_at || j.conclusion === 'skipped') continue;
    const sec = (Date.parse(j.completed_at) - Date.parse(j.started_at)) / 1000;
    if (!(sec > 0)) continue;
    const labels = j.labels || [];
    const pick = labels.map((l) => ({ l, r: mapLabel(l) })).find((x) => x.r.to) || { l: labels[0] || '?', r: mapLabel(labels[0] || '') };
    const key = `${j.workflow_name || ''}\u0000${j.name}\u0000${pick.l}`;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { workflow: j.workflow_name || '', job: j.name, label: pick.l, map: pick.r, runs: 0, sec: 0, now: 0, brisq: 0 }));
    g.runs++; g.sec += sec; sampled++;
    if (pick.r.to) {
      const v = pick.r.vcpu;
      const vendorPrice = PRICE[pick.r.vendor][v];
      // GitHub and most providers round each job up to the whole minute; brisq bills by the second.
      g.now += Math.ceil(sec / 60) * vendorPrice;
      g.brisq += (sec / 60) * PRICE.brisq[v];
    }
  }
  const rows = [...groups.values()].sort((a, b) => (b.now - a.now) || (b.sec - a.sec));
  const moved = rows.filter((r) => r.map.to);
  const tot = { now: moved.reduce((s, r) => s + r.now, 0), brisq: moved.reduce((s, r) => s + r.brisq, 0), sec: moved.reduce((s, r) => s + r.sec, 0) };
  return { rows, tot, sampled };
}

/* ------------------------------------------------------------------ rendering */
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (d) => (d >= 100 ? '$' + Math.round(d).toLocaleString('en-US') : d >= 1 ? '$' + d.toFixed(2) : d >= .01 ? '$' + d.toFixed(3) : d > 0 ? '<$0.01' : '$0');
const dur = (s) => { s = Math.round(s); if (s < 60) return `${s}s`; const m = Math.floor(s / 60), r = s % 60; if (m < 60) return r ? `${m}m ${r}s` : `${m}m`; return `${Math.floor(m / 60)}h ${m % 60}m`; };

const ICON_COPY = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="5" y="5" width="9" height="9" rx="2"/><path d="M11 5V3.5A1.5 1.5 0 009.5 2h-6A1.5 1.5 0 002 3.5v6A1.5 1.5 0 003.5 11H5"/></svg>';
const ICON_DL = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M8 2v8m0 0l-3-3m3 3l3-3M2.5 12.5v1h11v-1"/></svg>';

function renderDiff(conv) {
  const { lines, out, notes } = conv;
  const changed = new Set(conv.changes.map((c) => c.i));
  const noteAt = new Map();
  notes.forEach((n) => { if (!noteAt.has(n.i)) noteAt.set(n.i, []); if (!noteAt.get(n.i).includes(n.html)) noteAt.get(n.i).push(n.html); });
  const show = new Set();
  [...changed, ...noteAt.keys()].forEach((i) => { for (let k = i - 3; k <= i + 3; k++) if (k >= 0 && k < lines.length) show.add(k); });
  let html = '', last = -1, n = 0;
  for (let i = 0; i < lines.length; i++) {
    if (!show.has(i)) continue;
    if (i > last + 1) html += `<div class="gap">⋯ ${i - last - 1} unchanged line${i - last - 1 > 1 ? 's' : ''}</div>`;
    last = i;
    if (changed.has(i)) {
      html += `<div class="d"><span class="ln">${i + 1}</span><span class="sg">−</span>${esc(lines[i])}</div>`;
      html += `<div class="a"><span class="ln"></span><span class="sg">+</span>${esc(out[i])}</div>`;
    } else if (out[i] === null) {
      html += `<div class="d"><span class="ln">${i + 1}</span><span class="sg">−</span>${esc(lines[i])}</div>`;
    } else html += `<div><span class="ln">${i + 1}</span><span class="sg"></span>${esc(lines[i])}</div>`;
    (noteAt.get(i) || []).forEach((h) => { html += `<div class="note">${h}</div>`; n++; });
  }
  if (last < lines.length - 1 && last >= 0) html += `<div class="gap">⋯ ${lines.length - 1 - last} unchanged line${lines.length - 1 - last > 1 ? 's' : ''}</div>`;
  return html;
}

function renderFiles(workflows) {
  let total = 0;
  const cards = workflows.map((w, idx) => {
    const conv = convertWorkflow(w.text);
    w.conv = conv;
    total += conv.changes.length;
    const c = conv.changes.length;
    const head = `<div class="fh"><span class="fn">${esc(w.path || w.name)}</span><span class="cnt">${c ? `${c} line${c > 1 ? 's' : ''} changed` : 'no change needed'}</span>${c ? `<button type="button" data-copy="${idx}">${ICON_COPY}Copy</button><button type="button" data-dl="${idx}">${ICON_DL}Download</button>` : ''}</div>`;
    const body = c || conv.notes.length ? `<div class="diff">${renderDiff(conv)}</div>` : `<div class="nochange">No Linux jobs to move in this file.</div>`;
    return `<div class="card file">${head}${body}</div>`;
  });
  return { html: cards.join(''), total };
}

function renderCost(data, opts = {}) {
  const { rows, tot, sampled } = priceJobs(data.jobs);
  if (!sampled) return `<div class="sec"><h2>What your runs would cost</h2><p class="sub">We couldn’t find recent finished jobs for this repo, so there’s nothing to price yet. The workflow changes below still apply.</p></div>`;
  const runs = data.runsSampled || 1;
  const perRunNow = tot.now / runs, perRunB = tot.brisq / runs;
  const monthRuns = data.perDay ? data.perDay * 30 : null;
  const save = tot.now ? 1 - tot.brisq / tot.now : 0;
  const maxNow = Math.max(...rows.map((r) => r.now / r.runs), 1e-9);
  const tile = (k, v, d, win) => `<div class="stat${win ? ' win' : ''}"><div class="k">${k}</div><div class="v">${v}</div><div class="d">${d}</div></div>`;
  const nowName = [...new Set(rows.filter((r) => r.map.to).map((r) => VENDOR[r.map.vendor]))].join(' + ') || 'today';
  const stats = monthRuns
    ? tile(`A month on ${esc(nowName)}`, money(perRunNow * monthRuns), `≈ ${Math.round(monthRuns).toLocaleString('en-US')} runs at ${money(perRunNow)} each`)
      + tile('The same month on brisq', money(perRunB * monthRuns), `${money(perRunB)} a run, billed by the second`)
      + tile('You’d save', `${Math.round(save * 100)}%`, `${money((perRunNow - perRunB) * monthRuns)} a month`, true)
    : tile(`Per run on ${esc(nowName)}`, money(perRunNow), `${runs} recent runs checked`)
      + tile('Per run on brisq', money(perRunB), 'billed by the second')
      + tile('You’d save', `${Math.round(save * 100)}%`, 'on every run', true);
  const body = rows.slice(0, 14).map((r) => {
    const avg = r.sec / r.runs;
    if (!r.map.to) {
      return `<tr class="skipped"><td><span class="jn">${esc(r.job)}</span><span class="wf">${esc(r.workflow)}</span></td><td><span class="lbl">${esc(r.label)}</span></td><td class="n">${dur(avg)}</td><td class="n" colspan="2">stays where it is</td></tr>`;
    }
    const n = r.now / r.runs, b = r.brisq / r.runs;
    return `<tr><td><span class="jn">${esc(r.job)}</span><span class="wf">${esc(r.workflow)}</span></td>
      <td><span class="lbl">${esc(r.label)}</span><span class="arrow">→</span><span class="lbl to">${esc(r.map.to)}</span></td>
      <td class="n">${dur(avg)}</td>
      <td class="n">${money(n)}<div class="bar"><b style="width:${(n / maxNow) * 100}%"></b></div></td>
      <td class="n">${money(b)}<div class="bar"><b style="width:0"></b><b style="width:${(b / maxNow) * 100}%"></b></div></td></tr>`;
  }).join('');
  const freeNote = data.private === false && !opts.demo
    ? ' This repo is public, and GitHub runs public repos on its standard machines for free, so read these as what the same CI would cost in a private repo.'
    : '';
  return `<div class="sec"><h2>What your recent runs would cost</h2>
    <p class="sub">${opts.demo ? 'Demo data for a made-up repo.' : `From the ${runs} most recent finished runs (${sampled} jobs).`} Same jobs, same durations, priced at list rates.</p>
    <div class="stats">${stats}</div>
    <div class="tbl"><table><thead><tr><th>Job</th><th>Runs on</th><th class="n">Avg time</th><th class="n">Per run now</th><th class="n">On brisq</th></tr></thead><tbody>${body}</tbody></table></div>
    <p class="foot">Each job is priced on the brisq machine with the same vCPUs, using its real duration on today’s runner. brisq machines are often faster, which would lower this further, but we don’t count that.${freeNote} Free minutes not included.</p></div>`;
}

function renderAll(data, opts = {}) {
  const files = renderFiles(data.workflows);
  const head = opts.paste
    ? ''
    : `<div class="repohead"><h2 style="margin:0">${opts.demo ? 'acme/webapp' : `<a href="${esc(data.url)}" target="_blank" rel="noopener" style="color:inherit;text-decoration:none">${esc(data.repo)}</a>`}</h2>${opts.demo ? '<span class="tag">Demo</span>' : ''}</div>`;
  const notesCount = data.workflows.reduce((s, w) => s + w.conv.notes.length, 0);
  const filesSec = `<div class="sec"><h2>${opts.paste ? 'Your workflow, on brisq' : 'Your workflows, on brisq'}</h2>
    <p class="sub">${files.total ? `${files.total} line${files.total > 1 ? 's' : ''} to change across ${data.workflows.length} file${data.workflows.length > 1 ? 's' : ''}. Everything else stays exactly as you wrote it.` : 'Nothing to change: no jobs here run on machines brisq can replace.'}${notesCount ? ' Yellow notes mark jobs we left alone and why.' : ''}</p>
    ${files.html}</div>`;
  const cost = opts.paste ? '' : renderCost(data, opts);
  const cta = `<div class="cta"><h2>Ready to run it for real?</h2><p>brisq is in private beta. Join the waitlist and we’ll set up your organization, with 5,000 free minutes every month.</p>
    <div class="btns"><a class="p" href="index.html#join">Join the waitlist</a><a class="s" href="docs.html#overview">Read the docs</a></div></div>`;
  const outEl = $('#out');
  outEl.innerHTML = head + cost + filesSec + cta;
  outEl.hidden = false;
  current = data;
}

/* ------------------------------------------------------------------ demo data */
const DEMO_WORKFLOW = `name: CI

on:
  push:
    branches: [main]
  pull_request:

jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run lint

  test:
    runs-on: \${{ matrix.os }}
    strategy:
      fail-fast: false
      matrix:
        os: [ubuntu-latest, macos-latest]
        shard: [1, 2, 3]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npx vitest --shard=\${{ matrix.shard }}/3

  build:
    runs-on: ubuntu-latest-8-cores   # larger runner
    needs: [lint, test]
    steps:
      - uses: actions/checkout@v4
      - run: docker build -t acme/webapp .

  e2e:
    runs-on: ubuntu-24.04
    needs: build
    steps:
      - uses: actions/checkout@v4
      - run: npx playwright install --with-deps
      - run: npx playwright test
`;
const DEMO_RELEASE = `name: Release

on:
  push:
    tags: ['v*']

jobs:
  publish:
    runs-on: 'ubuntu-22.04'
    steps:
      - uses: actions/checkout@v4
      - run: npm ci && npm publish
        env:
          NODE_AUTH_TOKEN: \${{ secrets.NPM_TOKEN }}

  desktop-app:
    runs-on: windows-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm run build:win
`;
function demoData() {
  // Made-up timings for a mid-sized web app: 10 runs over ~2 days.
  const t0 = Date.parse('2026-12-07T09:00:00Z');
  const jobs = [];
  const add = (run, name, label, sec) => {
    const s = t0 + run * 4.6 * 36e5;
    jobs.push({ workflow_name: 'CI', name, labels: [label], conclusion: 'success', started_at: new Date(s).toISOString(), completed_at: new Date(s + sec * 1000).toISOString() });
  };
  for (let r = 0; r < 10; r++) {
    const j = (base) => base * (0.88 + ((r * 37) % 25) / 100);
    add(r, 'lint', 'ubuntu-latest', j(95));
    for (let s = 1; s <= 3; s++) {
      add(r, `test (ubuntu-latest, ${s})`, 'ubuntu-latest', j(372));
      add(r, `test (macos-latest, ${s})`, 'macos-latest', j(455));
    }
    add(r, 'build', 'ubuntu-latest-8-cores', j(318));
    add(r, 'e2e', 'ubuntu-24.04', j(640));
  }
  return { repo: 'acme/webapp', private: true, workflows: [{ name: 'ci.yml', path: '.github/workflows/ci.yml', text: DEMO_WORKFLOW }, { name: 'release.yml', path: '.github/workflows/release.yml', text: DEMO_RELEASE }], runsSampled: 10, jobs, perDay: 52 };
}

/* ------------------------------------------------------------------ UI wiring */
let current = null;
const status = $('#status');
const STEPS = ['Reading workflows', 'Reading recent runs', 'Timing every job'];
function showSteps(active) {
  status.innerHTML = `<div class="steps">${STEPS.map((s, i) => `<div class="s ${i < active ? 'done' : i === active ? 'on' : ''}"><i></i>${s}${i === active ? '…' : ''}</div>`).join('')}</div>`;
}
const showError = (html) => { status.innerHTML = `<div class="err" role="alert">${html}</div>`; };
const busy = (on) => { $('#goRepo').disabled = on; document.querySelectorAll('.chip').forEach((c) => (c.disabled = on)); };

async function runRepo(input) {
  const repo = parseRepo(input);
  if (!repo) return showError('Enter a repository like <b>owner/repo</b> or paste its GitHub link.');
  $('#repo').value = `${repo.owner}/${repo.name}`;
  try { history.replaceState(null, '', `?repo=${encodeURIComponent(`${repo.owner}/${repo.name}`)}`); } catch {}
  busy(true); $('#out').hidden = true;
  try {
    const data = await loadRepo(repo, showSteps);
    status.innerHTML = '';
    renderAll(data);
    $('#out').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  } catch (e) {
    if (e.kind === 'network') showError(`${esc(e.message)} Your network or browser may be blocking it. <button type="button" class="chip sample" data-act="demo">Run the demo</button> or paste a workflow instead.`);
    else showError(e.kind ? e.message : 'Something went wrong reading that repo. Try again, or paste a workflow instead.');
  } finally { busy(false); }
}

function runDemo() {
  status.innerHTML = '';
  try { history.replaceState(null, '', '?demo'); } catch {}
  renderAll(demoData(), { demo: true });
  $('#out').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}

function runPaste() {
  const t = $('#yaml').value;
  if (!t.trim()) return showError('Paste the contents of a workflow file first.');
  if (!/runs-on\s*:/.test(t)) return showError('That doesn’t look like a GitHub Actions workflow: there’s no <code>runs-on:</code> in it.');
  status.innerHTML = '';
  renderAll({ workflows: [{ name: 'workflow.yml', path: 'Your workflow', text: t }] }, { paste: true });
}

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 1800); }

// Tabs
const tabs = [$('#tRepo'), $('#tPaste')];
function selectTab(i) {
  tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
  $('#pRepo').hidden = i !== 0; $('#pPaste').hidden = i !== 1;
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => selectTab(i));
  t.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const n = (i + 1) % 2; selectTab(n); tabs[n].focus(); } });
});
selectTab(0);

$('#pRepo').addEventListener('submit', (e) => { e.preventDefault(); runRepo($('#repo').value); });
$('#goPaste').addEventListener('click', runPaste);
$('#sample').addEventListener('click', runDemo);
document.addEventListener('click', (e) => {
  const chip = e.target.closest('[data-repo]');
  if (chip) return runRepo(chip.dataset.repo);
  if (e.target.closest('[data-act=demo]')) return runDemo();
  const cp = e.target.closest('[data-copy]');
  if (cp && current) {
    const w = current.workflows[+cp.dataset.copy];
    navigator.clipboard.writeText(w.conv.result).then(() => toast(`Copied ${w.name}`), () => toast('Copy failed. Use Download instead.'));
  }
  const dl = e.target.closest('[data-dl]');
  if (dl && current) {
    const w = current.workflows[+dl.dataset.dl];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([w.conv.result], { type: 'text/yaml' }));
    a.download = w.name.endsWith('.yml') || w.name.endsWith('.yaml') ? w.name : 'workflow.yml';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
});

// Deep links: try.html?repo=owner/name, try.html?demo
const qs = new URLSearchParams(location.search);
if (qs.has('repo')) runRepo(qs.get('repo'));
else if (qs.has('demo')) runDemo();

// Exposed for tests.
window.brisqTry = { mapLabel, convertWorkflow, priceJobs, parseRepo };
})();
