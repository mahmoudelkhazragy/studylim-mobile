// Uploads the App Store screenshots in store/screenshots/{iphone,ipad} to the version being prepared,
// for every localization, replacing what is there. Also lists open review submissions that block "Add for Review".
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const key = fs.readFileSync(process.env.EXPO_ASC_API_KEY_PATH, 'utf8');
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function jwt() {
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: 'ES256', kid: process.env.EXPO_ASC_KEY_ID, typ: 'JWT' });
  const body = b64({ iss: process.env.EXPO_ASC_ISSUER_ID, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1' });
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  return `${head}.${body}.${sig}`;
}
const TOKEN = jwt();
async function api(method, p, body) {
  const res = await fetch(p.startsWith('http') ? p : `https://api.appstoreconnect.apple.com${p}`, {
    method, headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined,
  });
  const txt = await res.text();
  const j = txt ? JSON.parse(txt) : {};
  if (!res.ok) throw new Error(`${method} ${p} → ${res.status} ${JSON.stringify(j.errors?.map((e) => e.detail || e.title) ?? j).slice(0, 500)}`);
  return j;
}

const SETS = { iphone: 'APP_IPHONE_61', ipad: 'APP_IPAD_PRO_3GEN_129' };
const app = (await api('GET', '/v1/apps?filter[bundleId]=com.studylim.app')).data[0];
const versions = (await api('GET', `/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=10`)).data;
const v = versions.find((x) => ['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED'].includes(x.attributes.appStoreState || x.attributes.appVersionState)) || versions[0];
console.log(`version ${v.attributes.versionString} (${v.attributes.appStoreState})`);
const locs = (await api('GET', `/v1/appStoreVersions/${v.id}/appStoreVersionLocalizations`)).data;
for (const loc of locs) {
  const sets = (await api('GET', `/v1/appStoreVersionLocalizations/${loc.id}/appScreenshotSets?limit=50`)).data;
  for (const [dev, type] of Object.entries(SETS)) {
    const files = fs.readdirSync(`store/screenshots/${dev}`).filter((f) => f.endsWith('.png')).sort();
    let set = sets.find((s) => s.attributes.screenshotDisplayType === type);
    if (!set) set = (await api('POST', '/v1/appScreenshotSets', { data: { type: 'appScreenshotSets', attributes: { screenshotDisplayType: type }, relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: loc.id } } } } })).data;
    const old = (await api('GET', `/v1/appScreenshotSets/${set.id}/appScreenshots?limit=50`)).data;
    for (const o of old) await api('DELETE', `/v1/appScreenshots/${o.id}`);
    for (const f of files) {
      const buf = fs.readFileSync(path.join(`store/screenshots/${dev}`, f));
      const shot = (await api('POST', '/v1/appScreenshots', { data: { type: 'appScreenshots', attributes: { fileName: f, fileSize: buf.length }, relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: set.id } } } } })).data;
      for (const op of shot.attributes.uploadOperations) {
        const part = buf.subarray(op.offset, op.offset + op.length);
        const headers = Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value]));
        const r = await fetch(op.url, { method: op.method, headers, body: part });
        if (!r.ok) throw new Error(`upload ${f} part → ${r.status}`);
      }
      const md5 = crypto.createHash('md5').update(buf).digest('hex');
      await api('PATCH', `/v1/appScreenshots/${shot.id}`, { data: { type: 'appScreenshots', id: shot.id, attributes: { uploaded: true, sourceFileChecksum: md5 } } });
    }
    console.log(`${loc.attributes.locale} ${type}: ${files.length} uploaded (replaced ${old.length})`);
  }
}
// Wait for Apple to process, then report states.
await new Promise((r) => setTimeout(r, 20000));
for (const loc of locs) {
  const sets = (await api('GET', `/v1/appStoreVersionLocalizations/${loc.id}/appScreenshotSets?include=appScreenshots&limit=50`));
  for (const s of sets.data.filter((x) => Object.values(SETS).includes(x.attributes.screenshotDisplayType))) {
    const states = (sets.included || []).filter((i) => s.relationships.appScreenshots.data.some((d) => d.id === i.id)).map((i) => i.attributes.assetDeliveryState?.state);
    console.log(`${loc.attributes.locale} ${s.attributes.screenshotDisplayType}: ${states.join(', ')}`);
  }
}
try {
  const subs = (await api('GET', `/v1/reviewSubmissions?filter[app]=${app.id}&filter[state]=READY_FOR_REVIEW,WAITING_FOR_REVIEW,UNRESOLVED_ISSUES&include=items`));
  for (const s of subs.data) console.log(`open review submission ${s.id}: ${s.attributes.state}, items ${s.relationships?.items?.data?.length ?? '?'}`);
} catch (e) { console.log('review submissions:', e.message); }
