// The site as Google gets it: every address of the sitemap, and for the main pages Google's copy next to the visitor's.
// Read only. Run from .github/workflows/site-audit.yml (mode: google).
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const BASE = 'https://studylim.com', OUT = 'out';
fs.mkdirSync(`${OUT}/shots`, { recursive: true });
const BOT = 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
const get = async (u) => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { headers: { 'user-agent': BOT }, redirect: 'manual', signal: AbortSignal.timeout(40000) }); return { st: r.status, loc: r.headers.get('location'), xr: r.headers.get('x-robots-tag'), html: await r.text() }; } catch (e) { if (i === 2) return { st: 0, html: '', err: String(e).slice(0, 80) }; } } };
const un = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ');
const text = (h) => un(h.replace(/<head[\s\S]*?<\/head>/i, '').replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, ' ').replace(/<(nav|header|footer)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/(p|li|h\d|td|th|tr|div|dt|dd|summary|section)>/gi, '\n').replace(/<[^>]+>/g, ' ')).replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
const pick = (h, re) => un((h.match(re) || [])[1] || '');
const quick = !!process.env.ONLY;
const sm = quick ? [] : [...(await get(`${BASE}/sitemap.xml`)).html.matchAll(/<loc>([^<]+)/g)].map((m) => m[1]);
const urls = new Map();
for (const s of sm) for (const m of (await get(s)).html.matchAll(/<loc>([^<]+)<\/loc>/g)) urls.set(un(m[1]), s.split('sitemap-')[1].replace(/(-\d+)?\.xml/, ''));
console.log('sitemap', urls.size);
const all = [...urls], pages = [], links = new Map(); let k = 0;
await Promise.all(Array.from({ length: 8 }, async () => { while (k < all.length) {
  const [u, kind] = all[k++]; const r = await get(u); const h = r.html, t = text(h);
  const own = new Set([...h.matchAll(/<a\b[^>]*href="([^"#?]+)/g)].map((m) => un(m[1]).replace(/^\//, `${BASE}/`)).filter((x) => x.startsWith(BASE) && x !== u));
  for (const l of own) { if (!links.has(l)) links.set(l, new Set()); links.get(l).add(u); }
  pages.push({ u, kind, st: r.st, loc: r.loc, err: r.err, xr: r.xr, rb: pick(h, /<meta name="robots" content="([^"]*)/), can: pick(h, /<link rel="canonical" href="([^"]*)/), ti: pick(h, /<title[^>]*>([^<]*)/), d: pick(h, /<meta name="description" content="([^"]*)/), h1: pick(h, /<h1[^>]*>([\s\S]*?)<\/h1>/).replace(/<[^>]+>/g, '').trim(), w: t.split(/\s+/).length, out: own.size, t });
  if (pages.length % 200 === 0) console.log(pages.length);
} }));
// How much of a page is found word for word on its nearest sister: 6-word pieces, numbers left out.
const grams = (t) => { const w = t.replace(/[\d.,$€%]+/g, ' ').split(/\s+/).filter(Boolean), s = new Set(); for (let i = 0; i + 6 <= w.length; i++) s.add(w.slice(i, i + 6).join(' ')); return s; };
const where = new Map(); pages.forEach((p, i) => { p.g = grams(p.t); for (const g of p.g) { if (!where.has(g)) where.set(g, []); where.get(g).push(i); } });
for (const p of pages) { let common = 0; const c = new Map(); for (const g of p.g) { const l = where.get(g); if (l.length > 5) { common++; } if (l.length > 1 && l.length < 60) for (const j of l) if (pages[j] !== p) c.set(j, (c.get(j) || 0) + 1); }
  const best = [...c].sort((a, b) => b[1] - a[1])[0]; p.template = +(common / Math.max(1, p.g.size)).toFixed(2); p.twin = best ? +((best[1] + common) / Math.max(1, p.g.size)).toFixed(2) : p.template; p.twinOf = best ? pages[best[0]].u : ''; p.in = links.get(p.u)?.size || 0; }
const offMap = [...links].filter(([l]) => !urls.has(l)).map(([l, s]) => [l, s.size]).sort((a, b) => b[1] - a[1]);
fs.writeFileSync(`${OUT}/pages.json`, JSON.stringify(pages.map(({ g, t, ...p }) => p)));
fs.writeFileSync(`${OUT}/texts.json`, JSON.stringify(Object.fromEntries(pages.filter((p) => /\/(ar|en)\//.test(p.u) || /\/(ar|en)$/.test(p.u)).filter((p, i) => i % 6 === 0 || p.kind !== 'programs').map((p) => [p.u, p.t.slice(0, 9000)]))));
// Google's copy beside the visitor's
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const main = (process.env.EXTRA || '/ar /ar/universities/turkey/biruni-university /ar/programs/turkey/medicine-biruni-university /ar/programs/turkey/dentistry-istanbul-aydin-university /ar/study-in/turkey /ar/scholarships /ar/universities/turkey/biruni-university/scholarships /ar/blog/best-medical-majors-in-turkey /ar/universities /ar/programs /ar/programs/turkey /ar/study/medicine /en /en/universities/turkey/biruni-university /en/programs/turkey/medicine-biruni-university /ar/about').split(' ');
const ONE = process.env.ONLY === 'trial' ? 'onepage=1' : '';
const seen = async (path, ua, shot) => { if (ua === BOT && ONE) path += (path.includes('?') ? '&' : '?') + ONE; const c = await browser.createBrowserContext(), p = await c.newPage(); await p.setUserAgent(ua); await p.setViewport({ width: 412, height: 900, deviceScaleFactor: 1, isMobile: true });
  try { await p.goto(BASE + path, { waitUntil: 'networkidle2', timeout: 60000 }); } catch { /* slow third party */ }
  for (let y = 0; y < 16000; y += 700) { await p.evaluate((v) => window.scrollTo(0, v), y); await new Promise((r) => setTimeout(r, 60)); }
  await new Promise((r) => setTimeout(r, 1200));
  // Closed answers and tabs count too: Google reads them in the page's code.
  const o = await p.evaluate(() => { const b = document.body.cloneNode(true); b.querySelectorAll('script,style,noscript,svg,nav,header,footer').forEach((x) => x.remove()); b.querySelectorAll('p,li,h1,h2,h3,h4,td,th,tr,div,dt,dd,summary').forEach((x) => x.append('\n')); return { t: b.textContent, h: [...document.querySelectorAll('h1,h2')].map((x) => x.tagName + ' ' + x.textContent.trim()).slice(0, 40), ti: document.title, can: document.querySelector('link[rel=canonical]')?.href, js: document.scripts.length, img: document.images.length, links: document.links.length, sheet: document.styleSheets.length, copy: !!document.getElementById('server-copy'), rb: document.querySelector('meta[name=robots]')?.content, d: document.querySelector('meta[name=description]')?.content, alt: [...document.querySelectorAll('link[rel=alternate][hreflang]')].map((x) => x.hreflang).join(), ld: [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((x) => { try { const j = JSON.parse(x.textContent); return (Array.isArray(j) ? j : j['@graph'] || [j]).map((y) => String(y['@type'])); } catch { return ['BAD']; } }) }; });
  await p.evaluate(() => window.scrollTo(0, 0)); await p.screenshot({ path: `${OUT}/shots/${shot}.jpg`, type: 'jpeg', quality: 50, fullPage: false }); await c.close(); return o; };
const lines = (t) => t.split('\n').map((x) => x.replace(/\s+/g, ' ').trim()).filter((x) => x.split(' ').length >= 5);
const norm = (t) => t.replace(/[^\p{L}]+/gu, '');
const pairs = [];
for (const [i, path] of main.entries()) { const g = await seen(path, BOT, `g${i}`), v = await seen(path, UA, `v${i}`); const G = norm(g.t), V = norm(v.t), gl = lines(g.t), vl = lines(v.t);
  const onlyG = gl.filter((x) => !V.includes(norm(x))), onlyV = vl.filter((x) => !G.includes(norm(x)));
  pairs.push({ path, gWords: g.t.split(/\s+/).length, vWords: v.t.split(/\s+/).length, gOnly: `${onlyG.length}/${gl.length}`, vOnly: `${onlyV.length}/${vl.length}`, sampleG: onlyG.slice(0, 12).map((x) => x.slice(0, 160)), sampleV: onlyV.slice(0, 12).map((x) => x.slice(0, 160)), gH: g.h, vH: v.h, title: [g.ti, v.ti], can: [g.can, v.can], gx: [g.js, g.img, g.links, g.sheet], vx: [v.js, v.img, v.links, v.sheet], gm: [g.copy, g.rb, g.alt, g.ld.join()], vm: [v.copy, v.rb, v.alt, v.ld.join()], sameD: g.d === v.d }); console.log(path, pairs.at(-1).gOnly, pairs.at(-1).vOnly); }
await browser.close();
fs.writeFileSync(`${OUT}/result.json`, JSON.stringify({ at: new Date().toISOString(), n: urls.size, offMap: offMap.slice(0, 400), offCount: offMap.length, pairs }));
