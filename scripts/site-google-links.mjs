// Every address Google has shown: where does it lead now? Redirects are followed by hand; each final page is read once.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const SITE = 'https://studylim.com', UA = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
const links = readFileSync(new URL('./links.txt', import.meta.url), 'utf8').split('\n').filter(Boolean), pages = new Map();
const get = async (u) => {
  for (let t = 0; ; t++) try {
    const r = await fetch(u, { headers: { 'user-agent': UA }, redirect: 'manual', signal: AbortSignal.timeout(60000) });
    if (r.status >= 500 && t < 4) { await r.arrayBuffer(); await new Promise((d) => setTimeout(d, 4000 * (t + 1))); continue; }
    const to = r.status >= 300 && r.status < 400 ? new URL(r.headers.get('location'), u).href : '';
    const b = to ? (await r.arrayBuffer(), '') : await r.text();
    return { s: r.status, to, ni: /noindex/.test(b.match(/name="robots" content="([^"]*)/)?.[1] || r.headers.get('x-robots-tag') || ''), can: b.match(/rel="canonical" href="([^"]*)/)?.[1] || '', t: (b.match(/<title>([^<]*)/)?.[1] || '').slice(0, 90) };
  } catch (e) { if (t > 3) return { s: 0, to: '', e: String(e).slice(0, 80) }; await new Promise((d) => setTimeout(d, 3000)); }
};
const once = (u) => { if (!pages.has(u)) pages.set(u, get(u)); return pages.get(u); };
const out = []; let at = 0;
await Promise.all(Array.from({ length: 8 }, async () => {
  while (at < links.length) {
    const p = links[at++]; let u = SITE + p, hops = 0, r = await once(u);
    while (r.to && hops < 6) { u = r.to; hops++; r = await once(u); }
    out.push([p, hops, r.s, u.replace(SITE, ''), r.ni ? 1 : 0, (r.can || '').replace(SITE, ''), r.t || r.e || '']);
    if (out.length % 500 === 0) console.log(out.length, new Date().toISOString());
  }
}));
mkdirSync('out', { recursive: true }); writeFileSync('out/links.json', JSON.stringify(out));
