// TestFlight state: which builds testers can install. Prints numbers only, never testers' names or emails (public logs).
import crypto from 'node:crypto';
import fs from 'node:fs';
const key = fs.readFileSync(process.env.EXPO_ASC_API_KEY_PATH, 'utf8');
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const t = `${b64({ alg: 'ES256', kid: process.env.EXPO_ASC_KEY_ID, typ: 'JWT' })}.${b64({ iss: process.env.EXPO_ASC_ISSUER_ID, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`;
const jwt = `${t}.${crypto.sign('sha256', Buffer.from(t), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
const get = async (path) => { const r = await fetch(`https://api.appstoreconnect.apple.com/v1/${path}`, { headers: { Authorization: `Bearer ${jwt}` } }); const j = await r.json(); if (!r.ok) console.log(path.split('?')[0], r.status, JSON.stringify(j.errors?.[0]?.detail || '')); return j; };
const app = process.argv[2];
const builds = await get(`builds?filter[app]=${app}&sort=-uploadedDate&limit=8&include=buildBetaDetail,preReleaseVersion`);
const inc = Object.fromEntries((builds.included || []).map((x) => [x.id, x.attributes]));
for (const b of builds.data || []) {
  const d = inc[b.relationships.buildBetaDetail?.data?.id] || {};
  const u = await get(`builds/${b.id}/metrics/betaBuildUsages?limit=1`).catch(() => ({}));
  console.log('BUILD', b.attributes.version, b.attributes.processingState, 'expired', b.attributes.expired, 'internal', d.internalBuildState, 'external', d.externalBuildState, 'uploaded', b.attributes.uploadedDate, 'encryption', b.attributes.usesNonExemptEncryption, JSON.stringify(u.data?.[0]?.dataPoints?.[0]?.values || {}));
}
const groups = await get(`betaGroups?filter[app]=${app}&limit=20`);
for (const g of groups.data || []) {
  const n = await get(`betaGroups/${g.id}/betaTesters?limit=200`);
  const bs = await get(`betaGroups/${g.id}/builds?limit=20`);
  console.log('GROUP', g.attributes.isInternalGroup ? 'internal' : 'external', 'all builds', g.attributes.hasAccessToAllBuilds, 'testers', n.data?.length, 'states', JSON.stringify((n.data || []).map((x) => x.attributes.state || x.attributes.inviteType)), 'builds', (bs.data || []).map((x) => x.attributes.version).join(','));
}
