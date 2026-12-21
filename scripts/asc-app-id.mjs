// Prints the App Store Connect app id for com.studylim.app, using the App Store Connect API key.
import crypto from 'node:crypto';
import fs from 'node:fs';
const key = fs.readFileSync(process.env.EXPO_ASC_API_KEY_PATH, 'utf8');
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const head = b64({ alg: 'ES256', kid: process.env.EXPO_ASC_KEY_ID, typ: 'JWT' });
const body = b64({ iss: process.env.EXPO_ASC_ISSUER_ID, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' });
const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
const res = await fetch('https://api.appstoreconnect.apple.com/v1/apps?filter[bundleId]=com.studylim.app', { headers: { Authorization: `Bearer ${head}.${body}.${sig}` } });
const j = await res.json();
const id = j.data?.[0]?.id;
if (!id) { console.error('No App Store Connect app for com.studylim.app yet:', res.status, JSON.stringify(j).slice(0, 300)); process.exit(1); }
console.log(id);
