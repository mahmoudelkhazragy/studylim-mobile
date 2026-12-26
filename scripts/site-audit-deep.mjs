// Deep read-only audit of the public website: what every page downloads, what is slow, how programme search looks
// and what the exported PDFs look like. Run from .github/workflows/site-audit.yml (mode: deep). Never submits a form.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const BASE = 'https://studylim.com';
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const OUT = 'out';
fs.mkdirSync(`${OUT}/shots`, { recursive: true });
fs.mkdirSync(`${OUT}/pdf`, { recursive: true });
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
const FINAL = process.env.FINAL_ID || '';
const enc = encodeURIComponent;

const PAGES = {
  home: '/ar', home_en: '/en', programs: '/ar/programs', programs_med: `/ar/programs?major=${enc('الطب')}&degree=${enc('بكالوريوس')}`,
  universities: '/ar/universities', university: '/ar/universities/turkey/biruni-university', university_final: '/ar/universities/north-cyprus/final-international-university',
  program: '/ar/programs/turkey/medicine-biruni-university', scholarships: '/ar/scholarships',
  scholarship: '/ar/scholarships/turkey/al-biruni-university-6---medicine---english---2026-biruni-university',
  blog: '/ar/blog', article: '/ar/blog/Study-in-turkey', about: '/ar/about', contact: '/ar/contact', country_tr: '/ar/study-in/turkey', country_cy: '/ar/study-in/north-cyprus',
  accommodation: '/ar/accommodation', compare: '/ar/comparison', compare_programs: '/ar/programs-comparison', track: '/ar/track', apply: '/ar/apply', faq: '/ar/faq',
  agency: '/ar/agency/about', agency_join: '/ar/agency/join', admin_login: '/admin/login',
};
if (process.env.EXTRA) for (const kv of process.env.EXTRA.split(' ')) { const [k, ...rest] = kv.split('='); const v = rest.join('='); if (k && v) PAGES[k] = v; }
if (process.env.ONLY) for (const k of Object.keys(PAGES)) if (!process.env.ONLY.split(',').includes(k)) delete PAGES[k];
const result = { at: new Date().toISOString(), pages: {}, search: {}, pdf: {}, assets: {} };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const short = (u) => u.replace(BASE, '').replace(/^https:\/\/[a-z0-9]+\.supabase\.co/, 'SB:').slice(0, 170);

async function newPage(browser, { throttle = false, mobile = true } = {}) {
  const page = await browser.newPage();
  await page.setUserAgent(mobile ? UA : UA.replace('Mobile ', ''));
  await page.setViewport(mobile ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { width: 1440, height: 900 });
  const cdp = await page.createCDPSession();
  await cdp.send('Network.enable');
  if (throttle) {
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  return { page, cdp };
}

async function measure(owner, name, path, { cold = false, mobile = true } = {}) {
  // cold = a first visit with nothing cached; warm = a visitor who already opened another page.
  const ctx = cold ? await owner.createBrowserContext() : null;
  const browser = ctx || owner;
  const { page, cdp } = await newPage(browser, { throttle: mobile, mobile });
  const reqs = new Map(); const t0 = Date.now();
  cdp.on('Network.requestWillBeSent', (e) => reqs.set(e.requestId, { url: e.request.url, m: e.request.method, s: e.timestamp, init: e.initiator?.type }));
  cdp.on('Network.responseReceived', (e) => { const r = reqs.get(e.requestId); if (!r) return; const h = Object.fromEntries(Object.entries(e.response.headers).map(([k, v]) => [k.toLowerCase(), v]));
    Object.assign(r, { type: e.type, st: e.response.status, cc: h['cache-control'], cf: h['cf-cache-status'], ce: h['content-encoding'], mime: e.response.mimeType }); });
  cdp.on('Network.loadingFinished', (e) => { const r = reqs.get(e.requestId); if (r) { r.kb = e.encodedDataLength / 1024; r.e = e.timestamp; } });
  await page.evaluateOnNewDocument(() => {
    window.__v = { lcp: 0, cls: 0, el: '', url: '', tbt: 0 };
    new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__v.lcp = Math.round(e.startTime); window.__v.url = (e.url || '').slice(0, 170); window.__v.el = `${e.element?.tagName || ''} ${(e.element?.innerText || '').slice(0, 60)}`; } }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__v.cls += e.value; if (e.value > 0.02) (window.__v.shifts ||= []).push([+e.value.toFixed(3), Math.round(e.startTime), e.sources.slice(0, 3).map((x) => `${x.node?.tagName || x.node?.nodeName}.${String(x.node?.className || '').slice(0, 50)} ${Math.round(x.previousRect.y)}/${Math.round(x.previousRect.height)}>${Math.round(x.currentRect.y)}/${Math.round(x.currentRect.height)}`)]); } }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__v.tbt += Math.max(0, e.duration - 50); }).observe({ type: 'longtask', buffered: true });
  });
  await page.coverage.startJSCoverage({ resetOnNavigation: false });
  let err = null;
  try { await page.goto(BASE + path, { waitUntil: 'networkidle2', timeout: 90000 }); } catch (e) { err = String(e.message).slice(0, 120); }
  const idle = Date.now() - t0;
  const v = await page.evaluate(() => ({ ...window.__v, fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0), ttfb: Math.round(performance.getEntriesByType('navigation')[0]?.responseStart || 0), dom: document.querySelectorAll('*').length })).catch(() => ({}));
  const cov = await page.coverage.stopJSCoverage();
  const list = [...reqs.values()].filter((r) => r.kb != null && !r.url.startsWith('data:'));
  const by = {}; for (const r of list) { const k = r.type || 'Other'; (by[k] ||= { n: 0, kb: 0 }); by[k].n++; by[k].kb += r.kb; }
  for (const k of Object.keys(by)) by[k].kb = Math.round(by[k].kb);
  const js = cov.map((c) => ({ url: short(c.url), total: Math.round(c.text.length / 1024), used: Math.round(c.ranges.reduce((s, r) => s + r.end - r.start, 0) / 1024) })).sort((a, b) => (b.total - b.used) - (a.total - a.used));
  const api = list.filter((r) => /supabase\.co/.test(r.url) && /rest|rpc|functions/.test(r.url)).map((r) => ({ url: short(r.url).slice(0, 120), ms: Math.round((r.e - r.s) * 1000), kb: Math.round(r.kb), st: r.st })).sort((a, b) => b.ms - a.ms);
  const bucket = cold ? (mobile ? 'cold' : 'desktop') : 'pages'; (result[bucket] ||= {});
  result[bucket][name] = { path, err, idle, ...v, by, kb: Math.round(list.reduce((s, r) => s + r.kb, 0)), reqs: list.length,
    heavy: list.sort((a, b) => b.kb - a.kb).slice(0, 14).map((r) => ({ u: short(r.url), t: r.type, kb: Math.round(r.kb), cc: (r.cc || '').slice(0, 60), cf: r.cf, ce: r.ce })),
    js_total: js.reduce((s, x) => s + x.total, 0), js_used: js.reduce((s, x) => s + x.used, 0), js: js.slice(0, 10), api_n: api.length, api: api.slice(0, 8), ...(process.env.ONLY ? { api_all: list.filter((r) => /supabase\.co/.test(r.url) && /rest|rpc|functions/.test(r.url)).map((r) => short(r.url).slice(0, 170)) } : {}), hosts: [...new Set(list.map((r) => new URL(r.url).host))] };
  for (const r of list) if (/\/assets\/|\.(woff2?|webp|png|jpe?g|css|js)(\?|$)/.test(r.url)) { const h = new URL(r.url).host; const k = `${h} ${r.type}`; (result.assets[k] ||= {}); const c = `${(r.cc || 'none').slice(0, 60)} | ${r.cf || '-'}`; result.assets[k][c] = (result.assets[k][c] || 0) + 1; }
  const m = result[bucket][name];
  console.log(bucket, name, 'LCP', v.lcp, 'FCP', v.fcp, 'idle', idle, 'kb', m.kb, 'js', m.js_used, '/', m.js_total);
  if (process.env.ONLY && cold) {
    await wait(3000);
    result[bucket][name].text = await page.evaluate(() => (document.querySelector('main') || document.body).innerText.slice(0, 2500)).catch(() => '');
    await shot(page, `only-${name}`);
  }
  await page.close();
  if (ctx) await ctx.close();
}

async function shot(page, name, full = true) {
  const h = await page.evaluate(() => document.body.scrollHeight).catch(() => 900);
  const w = page.viewport().width;
  await page.screenshot({ path: `${OUT}/shots/${name}.jpg`, type: 'jpeg', quality: 72, ...(full ? { clip: { x: 0, y: 0, width: w, height: Math.min(h, 5200) } } : {}) }).catch(() => undefined);
}

async function pdf(browser, name, path, label) {
  const dir = `${process.cwd()}/${OUT}/pdf/${name}`; fs.mkdirSync(dir, { recursive: true });
  const { page } = await newPage(browser, { mobile: false });
  const b = await browser.target().createCDPSession();
  await b.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir, eventsEnabled: true });
  const errs = []; page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); }); page.on('pageerror', (e) => errs.push(String(e.message).slice(0, 200)));
  await page.goto(BASE + path, { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => undefined);
  await wait(2500);
  await shot(page, `pdfpage-${name}`, false);
  const t0 = Date.now();
  const clicked = await page.evaluate((l) => { const x = [...document.querySelectorAll('button')].find((e) => (e.innerText || '').includes(l)); if (x) x.click(); return x ? x.innerText.trim() : null; }, label);
  let files = [];
  for (let i = 0; i < 90 && clicked; i++) { await wait(1000); files = fs.readdirSync(dir).filter((f) => !f.endsWith('.crdownload')); if (files.length) break; }
  result.pdf[name] = { path, clicked, sec: Math.round((Date.now() - t0) / 1000), files: files.map((f) => ({ f, kb: Math.round(fs.statSync(`${dir}/${f}`).size / 1024) })), errs: errs.slice(0, 5) };
  console.log('pdf', name, JSON.stringify(result.pdf[name]));
  await page.close();
}

const browser = await puppeteer.launch({ executablePath: CHROME, args: ['--no-sandbox', '--lang=ar'], headless: 'new', protocolTimeout: 240000 });

if (!process.env.ONLY) {
console.log('== search');
for (const [n, p] of [['med', PAGES.programs_med], ['final', FINAL ? `/ar/programs?university=${FINAL}&degree=${enc('بكالوريوس')}` : null]]) {
  if (!p) continue;
  for (const mobile of [true, false]) {
    const { page } = await newPage(browser, { mobile });
    await page.goto(BASE + p, { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => undefined); await wait(2500);
    await shot(page, `search-${n}-${mobile ? 'mobile' : 'desktop'}`);
    if (mobile) result.search[n] = await page.evaluate(() => (document.querySelector('main')?.innerText || document.body.innerText).slice(0, 3500));
    await page.close();
  }
}
{ // type a specialisation the way a student would
  const { page } = await newPage(browser, { mobile: true });
  await page.goto(BASE + '/ar/programs', { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => undefined); await wait(2000);
  for (const [i, term] of ['الطب البشري', 'طب اسنان', 'صيدله', 'هندسة برمجيات', 'الطب', 'طب الأسنان'].entries()) {
    const box = await page.evaluateHandle(() => [...document.querySelectorAll('input,button,[role=combobox]')].find((e) => /التخصص/.test(e.placeholder || e.innerText || '')));
    const el = box.asElement(); if (!el) { result.search[`type_${i}`] = 'field not found'; break; }
    await el.click().catch(() => undefined); await wait(500);
    const inp = await page.evaluateHandle(() => { const a = document.activeElement; return a && a.tagName === 'INPUT' ? a : [...document.querySelectorAll('input')].reverse().find((e) => e.offsetParent); });
    const ie = inp.asElement(); if (ie) { await ie.click({ clickCount: 3 }).catch(() => undefined); await page.keyboard.press('Backspace'); await page.keyboard.type(term, { delay: 20 }); }
    await wait(1200);
    result.search[`type_${i}`] = { term, options: await page.evaluate(() => [...document.querySelectorAll('[role=option],[cmdk-item],[data-radix-popper-content-wrapper] button,li[role]')].map((e) => e.innerText.trim()).filter(Boolean).slice(0, 12)) };
    await shot(page, `type-${i}`, false);
    await page.keyboard.press('Escape'); await wait(400);
  }
  await page.close();
}
for (const [i, term] of ['الطب البشري', 'البيروني طب', 'منحة صيدلة'].entries()) { // the "search now" box in the header
  const { page } = await newPage(browser, { mobile: false });
  await page.goto(BASE + '/ar', { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => undefined); await wait(1500);
  const ok = await page.evaluate(() => { const b = [...document.querySelectorAll('button,a')].find((e) => /ابحث الآن|بحث/.test(e.innerText || e.getAttribute('aria-label') || '')); if (b) b.click(); return b ? (b.innerText || b.getAttribute('aria-label')).trim() : null; });
  await wait(1200);
  const box = await page.evaluateHandle(() => [...document.querySelectorAll('input')].find((e) => e.offsetParent));
  const el = box.asElement(); if (el) { await el.click().catch(() => undefined); await page.keyboard.type(term, { delay: 25 }); }
  await wait(3000);
  result.search[`site_${i}`] = { term, ok, url: page.url(), text: await page.evaluate(() => (document.querySelector('[role=dialog]')?.innerText || '').slice(0, 900)) };
  await shot(page, `site-${i}`, false);
  await page.close();
}

console.log('== pdf');
await pdf(browser, 'programs-medicine', PAGES.programs_med, 'PDF');
if (FINAL) await pdf(browser, 'programs-final', `/ar/programs?university=${FINAL}&degree=${enc('بكالوريوس')}`, 'PDF');
await pdf(browser, 'scholarships', '/ar/scholarships', 'PDF');

}
console.log('== speed');
if (!process.env.ONLY) for (const [n, p] of Object.entries(PAGES)) await measure(browser, n, p);
for (const [n, p] of Object.entries(PAGES)) await measure(browser, n, p, { cold: true });
if (!process.env.ONLY) for (const n of ['home', 'programs', 'program', 'university', 'scholarships', 'article', 'apply']) await measure(browser, n, PAGES[n], { cold: true, mobile: false });
await browser.close();
fs.writeFileSync(`${OUT}/result.json`, JSON.stringify(result, null, 1));
console.log('done');
