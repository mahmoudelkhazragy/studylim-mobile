// Read-only audit of the public website, run from GitHub Actions (.github/workflows/site-audit.yml).
// Visits public pages like a visitor, takes screenshots, runs Lighthouse, checks links. Never submits a form.
import puppeteer from 'puppeteer-core';
import lighthouse from 'lighthouse';
import { launch } from 'chrome-launcher';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const BASE = 'https://studylim.com';
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const OUT = 'out';
fs.mkdirSync(`${OUT}/shots`, { recursive: true });

const PAGES = {
  home: '/ar', home_en: '/en', universities: '/ar/universities', university: '/ar/universities/turkey/biruni-university',
  programs: '/ar/programs', program: '/ar/programs/turkey/medicine-biruni-university', programs_tr: '/ar/programs/turkey',
  scholarships: '/ar/scholarships', scholarship: '/ar/scholarships/turkey/al-biruni-university-6---medicine---english---2026-biruni-university',
  blog: '/ar/blog', article: '/ar/blog/Study-in-turkey', apply: '/ar/apply', about: '/ar/about', contact: '/ar/contact', faq: '/ar/faq',
  accommodation: '/ar/accommodation', country: '/ar/study-in/turkey', comparison: '/ar/comparison', finder: '/ar/programs/find',
  track: '/ar/track', notfound: '/ar/this-page-does-not-exist-xyz', unsubscribe: '/unsubscribe?token=invalid-test', agency: '/ar/agency/about', agency_join: '/ar/agency/join',
  program_en: '/en/programs/turkey/medicine-biruni-university', program_fa: '/fa/programs/turkey/medicine-biruni-university',
};
const UAS = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
  chrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
  googlebot: 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  bingbot: 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
  gptbot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)',
  oai_search: 'Mozilla/5.0 (compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot)',
  chatgpt_user: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot',
  perplexity: 'Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
  claudebot: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)',
  claude_user: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User@anthropic.com)',
  whatsapp: 'WhatsApp/2.23.20.0', facebook: 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
};
const result = { at: new Date().toISOString(), http: [], pages: {}, lighthouse: {}, links: {} };

function curl(url, ua, extra = []) {
  try {
    const out = execFileSync('curl', ['-sS', '-o', '/tmp/body', '-D', '/tmp/head', '-A', ua, '--max-time', '45', '-H', 'Accept: text/html,*/*',
      '-w', '%{http_code}|%{time_starttransfer}|%{time_total}|%{size_download}|%{redirect_url}', ...extra, url], { encoding: 'utf8' });
    const [code, ttfb, total, size, redir] = out.split('|');
    const head = fs.readFileSync('/tmp/head', 'utf8');
    const pick = (h) => (head.match(new RegExp(`^${h}:\\s*(.+)$`, 'im')) || [])[1]?.trim() || null;
    const body = fs.readFileSync('/tmp/body', 'utf8');
    const text = body.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    return { code: +code, ttfb: +ttfb, total: +total, kb: Math.round(size / 1024), redir: redir || null, cache: pick('cf-cache-status'), cc: pick('cache-control'), robots: pick('x-robots-tag'),
      server: pick('server'), hsts: pick('strict-transport-security'), csp: !!pick('content-security-policy'), xfo: pick('x-frame-options'), xcto: pick('x-content-type-options'), refpol: pick('referrer-policy'),
      title: (body.match(/<title[^>]*>([^<]*)/i) || [])[1]?.trim() || null, h1: (body.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1]?.replace(/<[^>]+>/g, '').trim().slice(0, 120) || null,
      words: text.split(' ').length, jsonld: (body.match(/application\/ld\+json/g) || []).length, challenge: /challenge-platform|Just a moment|cf-chl/i.test(body), sample: text.slice(0, 160) };
  } catch (e) { return { error: String(e.message).slice(0, 200) }; }
}

console.log('== http');
for (const p of ['/', '/ar', PAGES.program, PAGES.university, '/robots.txt', '/sitemap.xml', '/llms.txt']) for (const [n, ua] of Object.entries(UAS)) {
  if (p !== '/ar' && p !== PAGES.program && !['iphone', 'googlebot'].includes(n)) continue;
  result.http.push({ path: p, ua: n, ...curl(BASE + p, ua) });
}
for (const u of ['http://studylim.com/', 'https://www.studylim.com/', 'https://studylim.com/ar/', 'https://studylim.com/biruni-university', 'https://studylim.com/ar/faq'])
  result.http.push({ path: u, ua: 'iphone', ...curl(u, UAS.iphone) });
// repeat timings (is the page cached at the edge?)
result.repeat = Array.from({ length: 6 }, () => curl(BASE + '/ar', UAS.iphone)).map((r) => ({ code: r.code, ttfb: r.ttfb, cache: r.cache }));
result.repeatBot = Array.from({ length: 4 }, () => curl(BASE + PAGES.program, UAS.googlebot)).map((r) => ({ code: r.code, ttfb: r.ttfb, cache: r.cache, words: r.words }));

console.log('== browser');
const browser = await puppeteer.launch({ executablePath: CHROME, args: ['--no-sandbox', '--lang=ar'], headless: 'new' });
const linkSet = new Set();
async function visit(name, path, device) {
  const page = await browser.newPage();
  const mobile = device === 'mobile';
  await page.setUserAgent(mobile ? UAS.iphone : UAS.chrome);
  await page.setViewport(mobile ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { width: 1440, height: 900 });
  const errors = [], bad = []; let bytes = 0, js = 0, reqs = 0, api = 0;
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 220)); });
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + String(e.message).slice(0, 220)));
  page.on('response', async (r) => {
    reqs++; const u = r.url(); if (r.status() >= 400) bad.push(`${r.status()} ${u.slice(0, 160)}`);
    if (/supabase\.co/.test(u)) api++;
    try { const len = Number(r.headers()['content-length'] || 0) || (await r.buffer()).length; bytes += len; if (/\.js(\?|$)/.test(u) || /javascript/.test(r.headers()['content-type'] || '')) js += len; } catch { /* ignore */ }
  });
  await page.evaluateOnNewDocument(() => {
    window.__v = { lcp: 0, cls: 0, lcpEl: '' };
    new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__v.lcp = e.startTime; window.__v.lcpEl = (e.element?.tagName || '') + ' ' + (e.url || e.element?.className || '').toString().slice(0, 120); } }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__v.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
  });
  const t0 = Date.now(); let status = null, err = null;
  try { const r = await page.goto(BASE + path, { waitUntil: 'networkidle2', timeout: 60000 }); status = r?.status() ?? null; } catch (e) { err = String(e.message).slice(0, 160); }
  const idle = Date.now() - t0;
  await new Promise((r) => setTimeout(r, 1500));
  // scroll through so lazy content renders
  try { await page.evaluate(async () => { for (let y = 0; y < Math.min(document.body.scrollHeight, 12000); y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } window.scrollTo(0, 0); }); } catch { /* ignore */ }
  await new Promise((r) => setTimeout(r, 800));
  const info = await page.evaluate(() => {
    const q = (s) => [...document.querySelectorAll(s)];
    const vis = (e) => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none'; };
    const imgs = q('img');
    const btns = q('button,a,[role=button]').filter(vis);
    const text = document.body.innerText || '';
    return {
      title: document.title, desc: document.querySelector('meta[name=description]')?.content || null, canonical: document.querySelector('link[rel=canonical]')?.href || null, robots: document.querySelector('meta[name=robots]')?.content || null,
      lang: document.documentElement.lang, dir: document.documentElement.dir, h1: q('h1').map((h) => h.innerText.trim().slice(0, 140)), h2: q('h2').filter(vis).map((h) => h.innerText.trim().slice(0, 90)).slice(0, 40),
      height: document.body.scrollHeight, overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      images: imgs.length, brokenImages: imgs.filter((i) => i.complete && i.naturalWidth === 0 && i.src).map((i) => i.src.slice(0, 160)).slice(0, 12), noAlt: imgs.filter((i) => !i.alt).length,
      unnamedButtons: btns.filter((b) => !(b.innerText || '').trim() && !b.getAttribute('aria-label') && !b.title && !b.querySelector('img[alt]:not([alt=""])')).length,
      smallTargets: btns.filter((b) => { const r = b.getBoundingClientRect(); return r.width < 32 || r.height < 32; }).length, buttons: btns.length,
      links: q('a[href]').map((a) => a.href), v: window.__v, words: text.split(/\s+/).length, text: text.slice(0, 6000),
      placeholders: (text.match(/(lorem ipsum|undefined|\bnull\b|\bNaN\b|\{\{|\[object|TODO|coming soon|قريباً|قريبا)/gi) || []).slice(0, 10),
      fonts: [...new Set(q('body *').slice(0, 800).map((e) => getComputedStyle(e).fontFamily.split(',')[0]))].slice(0, 8), dom: q('*').length,
    };
  }).catch((e) => ({ evalError: String(e.message).slice(0, 160) }));
  for (const l of info.links || []) if (l.startsWith(BASE)) linkSet.add(l.split('#')[0]);
  try {
    await page.screenshot({ path: `${OUT}/shots/${name}-${device}-top.jpg`, type: 'jpeg', quality: 72 });
    if (mobile || ['home', 'program', 'university', 'scholarship'].includes(name)) await page.screenshot({ path: `${OUT}/shots/${name}-${device}-full.jpg`, type: 'jpeg', quality: 55, clip: { x: 0, y: 0, width: mobile ? 390 : 1440, height: Math.min(info.height || 844, mobile ? 7000 : 6500) } });
  } catch (e) { info.shotError = String(e.message).slice(0, 120); }
  const ext = (info.links || []).filter((l) => !l.startsWith(BASE)).slice(0, 40);
  delete info.links;
  result.pages[`${name}:${device}`] = { path, status, err, idle_ms: idle, bytes_kb: Math.round(bytes / 1024), js_kb: Math.round(js / 1024), reqs, api, errors: [...new Set(errors)].slice(0, 12), bad: [...new Set(bad)].slice(0, 12), ...info, ext };
  await page.close();
  console.log(name, device, status, idle, 'ms', Math.round(bytes / 1024), 'KB');
}
for (const [n, p] of Object.entries(PAGES)) { await visit(n, p, 'mobile'); if (['home', 'universities', 'university', 'programs', 'program', 'scholarships', 'scholarship', 'article', 'blog', 'apply', 'about', 'contact', 'country', 'notfound', 'agency'].includes(n)) await visit(n, p, 'desktop'); }
await browser.close();

console.log('== links');
const links = [...linkSet].filter((l) => !/\/(admin|agency\/login|dorm-portal)/.test(l)).slice(0, 220);
const codes = {};
for (const l of links) { const r = curl(l, UAS.googlebot); const k = r.code ?? 'err'; codes[k] = (codes[k] || 0) + 1; if (r.code !== 200) (result.links.bad ||= []).push({ url: l, code: r.code, redir: r.redir }); }
result.links.checked = links.length; result.links.codes = codes;

console.log('== lighthouse');
for (const n of ['home', 'program', 'university', 'scholarship', 'article', 'programs', 'apply']) {
  const chrome = await launch({ chromePath: CHROME, chromeFlags: ['--headless=new', '--no-sandbox'] });
  try {
    const r = await lighthouse(BASE + PAGES[n], { port: chrome.port, output: 'json', logLevel: 'error', formFactor: 'mobile', onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'] });
    const a = r.lhr.audits; const c = r.lhr.categories;
    result.lighthouse[n] = {
      scores: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, Math.round((v.score ?? 0) * 100)])),
      fcp: Math.round(a['first-contentful-paint'].numericValue), lcp: Math.round(a['largest-contentful-paint'].numericValue), tbt: Math.round(a['total-blocking-time'].numericValue), cls: +a['cumulative-layout-shift'].numericValue.toFixed(3),
      si: Math.round(a['speed-index'].numericValue), tti: Math.round(a.interactive?.numericValue || 0), bytes_kb: Math.round((a['total-byte-weight']?.numericValue || 0) / 1024),
      opportunities: Object.values(a).filter((x) => (x.details?.overallSavingsMs || 0) > 150 || (x.metricSavings && Object.values(x.metricSavings).some((v) => v > 150))).map((x) => ({ id: x.id, title: x.title, ms: Math.round(x.details?.overallSavingsMs || Math.max(...Object.values(x.metricSavings || { a: 0 }))) })).sort((x, y) => y.ms - x.ms).slice(0, 10),
      failed: Object.entries(c).flatMap(([k, v]) => k === 'performance' ? [] : v.auditRefs.filter((q) => q.weight > 0 && a[q.id].score !== null && a[q.id].score < 1).map((q) => `${k}: ${a[q.id].title}`)).slice(0, 24),
    };
    console.log(n, JSON.stringify(result.lighthouse[n].scores), 'LCP', result.lighthouse[n].lcp);
  } catch (e) { result.lighthouse[n] = { error: String(e.message).slice(0, 200) }; } finally { await chrome.kill(); }
}
fs.writeFileSync(`${OUT}/result.json`, JSON.stringify(result, null, 1));
console.log('done');
