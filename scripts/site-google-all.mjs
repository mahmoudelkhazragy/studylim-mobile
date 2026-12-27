// Every address of the sitemap opened in a real browser as Googlebot, before and after the page's own code has run.
// Read only. Run from .github/workflows/site-audit.yml (mode: google, only: all).
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const BASE = 'https://studylim.com', OUT = 'out';
fs.mkdirSync(`${OUT}/shots`, { recursive: true });
const BOT = 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
const get = async (u) => { for (let i = 0; i < 3; i++) { try { return await (await fetch(u, { headers: { 'user-agent': BOT }, signal: AbortSignal.timeout(60000) })).text(); } catch { /* again */ } } return ''; };
const locs = (h) => [...h.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, '&'));
let urls = [];
for (const s of locs(await get(`${BASE}/sitemap.xml`))) urls.push(...locs(await get(s)));
urls = [...new Set(urls)];
const every = Number(process.env.EXTRA || 1); urls = urls.filter((_, i) => i % every === 0);
console.log('pages', urls.length);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const look = () => { const q = (s) => document.querySelector(s); const all = (s) => [...document.querySelectorAll(s)]; const b = document.body.cloneNode(true); b.querySelectorAll('script,style,noscript,svg,nav,header,footer').forEach((x) => x.remove()); b.querySelectorAll('p,li,h1,h2,h3,td,th,div,button,a').forEach((x) => x.append(' ')); const t = b.textContent.replace(/\s+/g, ' ');
  return { ti: document.title, can: all('link[rel=canonical]').map((x) => x.href), rb: all('meta[name=robots],meta[name=googlebot]').map((x) => x.content), d: q('meta[name=description]')?.content || '', h1: all('h1').map((x) => x.textContent.trim().slice(0, 140)), h2: all('h2').map((x) => x.textContent.trim().slice(0, 80)), alt: all('link[rel=alternate][hreflang]').map((x) => `${x.hreflang}=${x.href}`), lang: document.documentElement.lang, dir: document.documentElement.dir, w: t.split(' ').length, links: [...new Set(all('a[href]').map((x) => x.href).filter((x) => x.startsWith('https://studylim.com')))], noalt: all('img:not([alt])').length, ld: all('script[type="application/ld+json"]').flatMap((x) => { try { const j = JSON.parse(x.textContent); return (Array.isArray(j) ? j : j['@graph'] || [j]).map((y) => String(y['@type'])); } catch { return ['BAD']; } }), odd: (t.match(/undefined|\bNaN\b|\[object|\bnull\b|\{\{|Invalid Date|lorem|\*\*|##/g) || []).slice(0, 5), t }; };
const out = [], linked = new Map(); let k = 0;
await Promise.all(Array.from({ length: 8 }, async () => {
  const c = await browser.createBrowserContext(); 
  while (k < urls.length) { const u = urls[k++], p = await c.newPage(), errs = [], bad = []; let st = 0, xr = '';
    await p.setUserAgent(BOT); await p.setViewport({ width: 412, height: 9000, isMobile: true });
    p.on('pageerror', (e) => errs.push(String(e).slice(0, 140)));
    p.on('response', (r) => { if (r.url() === u) { st = r.status(); xr = r.headers()['x-robots-tag'] || ''; } else if (r.status() >= 400 && /studylim|supabase/.test(r.url())) bad.push(`${r.status()} ${r.url().slice(0, 140)}`); });
    await p.setRequestInterception(true); p.on('request', (r) => (/image|media|font/.test(r.resourceType()) || /google|facebook|clarity|hotjar|sentry/.test(new URL(r.url()).hostname) ? r.abort() : r.continue()));
    let a = null, z = null, fail = '';
    try { await p.goto(u, { waitUntil: 'domcontentloaded', timeout: 60000 }); a = await p.evaluate(look); await p.waitForNetworkIdle({ idleTime: 900, timeout: 25000 }).catch(() => { fail = 'busy'; }); z = await p.evaluate(look); } catch (e) { fail = String(e).slice(0, 100); }
    for (const l of new Set([...(a?.links || []), ...(z?.links || [])])) { const x = l.split(/[?#]/)[0]; if (!linked.has(x)) linked.set(x, []); if (linked.get(x).length < 3) linked.get(x).push(u); }
    const ar = z ? (z.t.match(/[\u0600-\u06ff]+/g) || []).length : 0, la = z ? (z.t.match(/[A-Za-z]{3,}/g) || []).length : 0;
    if (a) { delete a.t; a.links = a.links.length; } if (z) { const lang = u.split('/')[3]; z.foreign = lang === 'ar' ? '' : (z.t.match(/[^.!?|]{0,60}[\u0600-\u06ff][\u0600-\u06ff\s،.\-0-9]{25,160}/g) || []).slice(0, 4); delete z.t; z.links = z.links.length; }
    out.push({ u, st, xr, fail, errs: errs.slice(0, 3), bad: bad.slice(0, 4), a, z, ar, la }); await p.close();
    if (out.length % 100 === 0) console.log(out.length);
  } await c.close(); }));
await browser.close();
// Links inside the site that lead nowhere.
const inMap = new Set(urls), rest = [...linked].filter(([l]) => !inMap.has(l) && !/\/(apply|agency|admin|student|login|auth)/.test(l)); const dead = []; let j = 0;
await Promise.all(Array.from({ length: 8 }, async () => { while (j < rest.length) { const [l, from] = rest[j++]; try { const r = await fetch(l, { headers: { 'user-agent': BOT }, redirect: 'manual', signal: AbortSignal.timeout(40000) }); if (r.status !== 200) dead.push([r.status, l, r.headers.get('location') || '', from]); } catch (e) { dead.push([0, l, String(e).slice(0, 60), from]); } } }));
fs.writeFileSync(`${OUT}/all.json`, JSON.stringify({ at: new Date().toISOString(), pages: out, rest: rest.length, dead }));
console.log('done', out.length, 'links', rest.length, 'not ok', dead.length);
