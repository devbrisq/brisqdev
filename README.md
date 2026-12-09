# brisq — website

Static site, no build step. Upload the whole folder to any static host
(Vercel, Netlify, Cloudflare Pages, GitHub Pages) and it works.

## Files

| File | What it is |
|---|---|
| `index.html` | Landing page |
| `try.html` | “Try it” page: reads a public repo’s workflows and recent runs from GitHub’s API in the visitor’s browser, rewrites `runs-on` to brisq and prices the same jobs. Also a paste mode and an offline demo (`try.html?demo`). Prices live at the top of `js/try.js`; keep them in step with `js/index.js`. |
| `docs.html` | Docs (pages switch by `#hash`, e.g. `docs.html#agent`) |
| `status.html` | Status page (sample figures) |
| `404.html` | "Page not found" — most hosts pick it up automatically |
| `terms.html`, `privacy.html` | **Drafts** of Terms of Service and Privacy Policy — fill in and get reviewed |
| `css/` | One stylesheet per page: `index.css`, `docs.css`, `status.css`, `404.css`, `legal.css` (Terms + Privacy) |
| `js/` | One script per page (`index.js`, `docs.js`, `status.js`, `404.js`), `common.js` (shared painter + theme, used by docs, status and 404) and `boot.js` (marks the page as JS-enabled before it paints) |
| `og.jpg` | Preview image when the link is shared (1200×630) |
| `favicon.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `site.webmanifest` | Icons |
| `robots.txt`, `sitemap.xml` | For search engines |
| `logos/` | Official agent logos go here, then list them in `AGENT_LOGOS` in `js/index.js` and `js/docs.js` (see `logos/README.txt`) |

## Before you go live

### 1. Site config (top of `js/index.js`)

```js
const CONFIG={
  APP_URL:'',            // your app's sign-up URL. Empty = buttons open the waitlist form.
  WAITLIST_ENDPOINT:'https://api.getbrisq.dev/waitlist',  // the brisq-runner API (see brisq-runner/README.md)
  CONTACT_EMAIL:'hello@getbrisq.dev'
};
```

- **Waitlist.** Sign-ups are saved by the brisq-runner API (`/waitlist`); download them from
  `/admin/waitlist.csv`. While the API isn't reachable, the form falls back to opening the
  visitor's email app with a message to `CONTACT_EMAIL`, so no sign-up is lost.
  The form sends `email` and `github_org` (plus a hidden `website` field that catches bots).
- **Launch day.** Set `APP_URL` and every "Join the waitlist" / "Get access" button turns
  into "Get started on GitHub" / "Sign in" linking there.

### 2. Domain
Every `https://getbrisq.dev` is a placeholder. Search-and-replace it in all `.html` files,
`robots.txt` and `sitemap.xml`. The share preview (`og.jpg`) only appears once it's reachable at that domain.

### 3. Legal pages
`terms.html` and `privacy.html` are filled in for a pre-launch beta (Indonesian law, Stripe, Hetzner,
Cloudflare, 30-day logs). Before you take payments: add your registered company name and address
once you have one, have a lawyer review both pages, then remove the yellow box at the top.

### 4. Analytics
Each page has a comment `<!-- Analytics: paste … snippet here -->` in its `<head>`. Paste your
Plausible / Umami / Vercel Analytics snippet there, and name the tool in `privacy.html`.

### 5. Numbers and promises to confirm
- Your prices, the free-minutes allowance and the refund promise (landing page FAQ, Docs, Terms).
- Other providers' prices in the comparison chart and billing slider — check each one's current pricing page.
- The Status page says “Preview · Sample data” until the brisq-runner API answers at `https://api.getbrisq.dev/status.json`; then the banner shows live hosts, running and queued jobs. The charts stay sample data until you wire them to real monitoring.

### 6. Footer links
Footers show "© 2026" and the contact email. The docs link to `github.com/devbrisq/brisqdev/tree/main/brisq-skills`:
create that GitHub organization and push the `brisq-skills` folder there (or change the link).

## Deploying on Vercel

`vercel.json` is included. Import the folder (or its GitHub repo) as a project with Framework Preset **Other** and no build command. It sets:

- **Security headers**, including a Content-Security-Policy that only allows this site, Google Fonts, `api.getbrisq.dev` (waitlist + status) and GitHub’s API (Try it page).
- **Longer caching** for logos and images. HTML, CSS and JS keep Vercel’s default (always fresh).

If you add an analytics script, add its domain to `script-src` and `connect-src` in `vercel.json`, or the browser will block it. `404.html` is used automatically for missing pages.

## Backend on Vercel (waitlist, stats, status)

The site has its own small backend in `api/` (Vercel Functions, no server to run):

| Endpoint | What it does |
|---|---|
| `POST /api/waitlist` | Saves a sign-up (email, GitHub org). Rate-limited, bot honeypot, same-site only. |
| `GET /api/stats` | Public numbers (waitlist size). The landing page calls it on load. |
| `GET /api/status` | What is running right now. The Status page shows it. |
| `GET /api/health` | Liveness check. |
| `GET /api/repo?repo=owner/name` | Reads a public repo's workflows and recent runs from GitHub for the Try it page. Cached 10 min, 30 lookups per IP per hour. |
| `GET /api/waitlist-export` | CSV of sign-ups. Needs `Authorization: Bearer $ADMIN_TOKEN`. |

One-time setup in the Vercel dashboard:
1. **Storage → Create → Upstash for Redis** (free plan) → connect it to this project. Vercel adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` for you.
2. **Settings → Environment Variables** → add `ADMIN_TOKEN` (a long random string: `openssl rand -hex 32`).
   Optional: add `GITHUB_TOKEN`, a GitHub fine-grained token with **Public repositories (read-only)** access. Without it the Try it page shares GitHub's 60-per-hour anonymous limit across all visitors; with it, 5,000 per hour.
3. **Redeploy.**

Download the list: `curl -H "Authorization: Bearer $ADMIN_TOKEN" https://getbrisq.dev/api/waitlist-export -o waitlist.csv`

Until the store is connected, the API answers 503 and the form falls back to email, so no sign-up is lost.
When the runner control plane (brisq-runner) is live, set `RUNNER_STATUS_URL=https://api.getbrisq.dev/status.json` and the Status page shows live runner numbers.

Tests: `npm test`.
