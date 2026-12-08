import { json } from './_lib/store.js';
export function GET() { return json({ ok: true, service: 'brisq-site', at: new Date().toISOString() }); }
