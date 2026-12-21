// Fills the App Store listing for StudyLim through the App Store Connect API (everything the API allows).
// Not possible through the API: App Privacy answers, screenshots, review contact details, the demo
// password and pressing Submit. This repo is public, so it holds no personal contact details.
import crypto from 'node:crypto';
import fs from 'node:fs';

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
async function api(method, path, body) {
  const res = await fetch(`https://api.appstoreconnect.apple.com${path}`, {
    method, headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined,
  });
  const txt = await res.text();
  const j = txt ? JSON.parse(txt) : {};
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${JSON.stringify(j.errors?.map((e) => e.detail || e.title) ?? j).slice(0, 600)}`);
  return j;
}
const results = [];
async function step(name, fn) {
  try { const r = await fn(); results.push(`OK   ${name}${r ? ` — ${r}` : ''}`); }
  catch (e) { results.push(`FAIL ${name} — ${e.message}`); }
}

const BUNDLE = 'com.studylim.app';
const VERSION = '2.0.0';
const app = (await api('GET', `/v1/apps?filter[bundleId]=${BUNDLE}`)).data[0];
if (!app) throw new Error('App not found in App Store Connect');
const appId = app.id;

const L = {
  'ar-SA': {
    name: 'StudyLim', subtitle: 'جامعات تركيا وقبرص وماليزيا', privacy: 'https://studylim.com/ar/privacy',
    keywords: 'الدراسة في تركيا,جامعات تركيا,قبرص,ماليزيا,طب بشري,طب أسنان,صيدلة,منح دراسية,قبول جامعي,ستديليم',
    promo: 'قدّم على الجامعات الخاصة في تركيا وقبرص وماليزيا من موبايلك، وارفع مستنداتك وتابع طلبك خطوة بخطوة.',
    support: 'https://studylim.com/ar/contact', marketing: 'https://studylim.com/ar',
    description: `ستديليم بيسهّل عليك الدراسة في الجامعات الخاصة في تركيا وقبرص الشمالية وماليزيا، من أول ما تدوّر على التخصص لحد ما يوصلك القبول.

من التطبيق تقدر:
• تتصفح آلاف البرامج والجامعات وتشوف الرسوم والمدة ولغة الدراسة وشروط القبول.
• تدوّر باسم التخصص أو الجامعة وتفلتر حسب الدولة والدرجة واللغة والسعر.
• تحفظ البرامج وتقارن بين لحد 3 برامج.
• تقدّم طلب حقيقي على لحد 3 برامج وترفع جواز السفر والشهادات من الصور أو الكاميرا أو الملفات.
• تتابع حالة طلبك والمستندات الناقصة بكود المتابعة.
• تقرأ المنح الدراسية والمقالات وتسأل المساعد الذكي أو مستشار على واتساب.

التطبيق متاح بالعربية والإنجليزية والتركية والروسية والفارسية والتركمانية والأوزبكية. مش محتاج تعمل حساب عشان تقدّم.`,
  },
  'en-US': {
    name: 'StudyLim', subtitle: 'Study abroad made simple', privacy: 'https://studylim.com/en/privacy',
    keywords: 'study in turkey,university,cyprus,malaysia,medicine,dentistry,pharmacy,scholarship,admission,apply',
    promo: 'Apply to private universities in Turkey, Cyprus and Malaysia from your phone, upload your documents and follow your application step by step.',
    support: 'https://studylim.com/en/contact', marketing: 'https://studylim.com/en',
    description: `StudyLim makes studying at private universities in Turkey, Northern Cyprus and Malaysia simple, from your first search to your acceptance.

In the app you can:
• Browse thousands of programs and universities with fees, duration, language and admission requirements.
• Search by program or university and filter by country, degree, language and fee.
• Save programs and compare up to 3 side by side.
• Submit a real application to up to 3 programs and upload your passport and certificates from Photos, the camera or Files.
• Follow your application status and any missing documents with your tracking code.
• Read about scholarships and study guides, and ask the assistant or an advisor on WhatsApp.

Available in Arabic, English, Turkish, Russian, Persian, Turkmen and Uzbek. No account is needed to apply.`,
  },
};

const NOTES = `StudyLim helps students apply to private universities in Turkey, Northern Cyprus and Malaysia. Students do not need an account: every student feature works without signing in.

How to test the student journey (about 3 minutes):
1. On first launch choose a language (English is fine).
2. Home → tap a program, or open Programs and type "dentistry" in the search bar; pick a suggestion or a result.
3. On the program page tap "Apply now".
4. Step 1: the program is already selected. Tap Next.
5. Step 2: enter any name and a phone number such as +90 555 000 0000, then tap Next. A Cloudflare check runs in the background.
6. Step 3: upload any image for Passport and High-school certificate (Photos, Camera or Files), then Submit. Review submissions are marked as tests by our team; no real data is needed.
7. Home → Track your application: enter the tracking code DEAL-20261221-4d6891c3 to see a sample application with its status.

Other features: save and compare programs, scholarships, articles, the study assistant, 7 languages (Account → Language).

Sign in (Account → Sign in) is only for StudyLim staff and partner agents, whose accounts we create. The demo agent account in the Sign-In Information fields sees sample data only.

Account deletion: signed-in users can request deletion in Account → Request account deletion. Students have no accounts.

Permissions: Photos and Camera are requested only when a student uploads a document; Microphone only when a team member records a voice note; Face ID only to lock the team app.`;

await step('content rights', async () => {
  await api('PATCH', `/v1/apps/${appId}`, { data: { type: 'apps', id: appId, attributes: { contentRightsDeclaration: 'DOES_NOT_USE_THIRD_PARTY_CONTENT' } } });
});

const infos = (await api('GET', `/v1/apps/${appId}/appInfos`)).data;
const info = infos.find((i) => !['READY_FOR_SALE', 'REPLACED_WITH_NEW_INFO'].includes(i.attributes.appStoreState || i.attributes.state)) || infos[0];
await step('categories Education / Reference', async () => {
  await api('PATCH', `/v1/appInfos/${info.id}`, { data: { type: 'appInfos', id: info.id, relationships: {
    primaryCategory: { data: { type: 'appCategories', id: 'EDUCATION' } }, secondaryCategory: { data: { type: 'appCategories', id: 'REFERENCE' } } } } });
});
await step('age rating (all none)', async () => {
  const d = (await api('GET', `/v1/appInfos/${info.id}/ageRatingDeclaration`)).data;
  const attrs = {};
  for (const [k, v] of Object.entries(d.attributes || {})) {
    if (typeof v === 'boolean') attrs[k] = false;
    else if (typeof v === 'string' && /NONE|INFREQUENT|FREQUENT/.test(v)) attrs[k] = 'NONE';
  }
  for (const k of ['alcoholTobaccoOrDrugUseOrReferences', 'contests', 'gamblingSimulated', 'horrorOrFearThemes', 'matureOrSuggestiveThemes', 'medicalOrTreatmentInformation', 'profanityOrCrudeHumor', 'sexualContentGraphicAndNudity', 'sexualContentOrNudity', 'violenceCartoonOrFantasy', 'violenceRealistic', 'violenceRealisticProlongedGraphicOrSadistic']) attrs[k] ??= 'NONE';
  for (const k of ['gambling', 'unrestrictedWebAccess', 'lootBox']) attrs[k] ??= false;
  // Overrides are not questions: leave them alone (Apple rejects setting both versions).
  for (const k of Object.keys(attrs)) if (/override/i.test(k)) delete attrs[k];
  delete attrs.kidsAgeBand;
  // Apple adds questions over time; answer each one it asks for: content levels NONE, yes/no questions false.
  const level = /weapon|violence|horror|profan|sexual|alcohol|gambling|mature|medical|contest/i;
  for (let i = 0; i < 6; i++) {
    try {
      await api('PATCH', `/v1/ageRatingDeclarations/${d.id}`, { data: { type: 'ageRatingDeclarations', id: d.id, attributes: attrs } });
      return `${Object.keys(attrs).length} answers`;
    } catch (e) {
      const msg = String(e.message);
      const missing = [...msg.matchAll(/value for the attribute '([A-Za-z]+)'/g)].map((m) => m[1]);
      const badType = [...msg.matchAll(/'([A-Za-z]+)'[^"]*(?:invalid|not a valid|must be)/gi)].map((m) => m[1]);
      if (!missing.length && !badType.length) throw e;
      for (const k of missing) attrs[k] = level.test(k) ? 'NONE' : false;
      for (const k of badType) attrs[k] = typeof attrs[k] === 'boolean' ? 'NONE' : false;
      console.log('age rating retry with', missing.concat(badType).join(', '));
    }
  }
  throw new Error('age rating still incomplete');
});
const infoLocs = (await api('GET', `/v1/appInfos/${info.id}/appInfoLocalizations`)).data;
for (const [loc, x] of Object.entries(L)) {
  await step(`app info ${loc}`, async () => {
    const attributes = { name: x.name, subtitle: x.subtitle, privacyPolicyUrl: x.privacy };
    const have = infoLocs.find((l) => l.attributes.locale === loc);
    if (have) await api('PATCH', `/v1/appInfoLocalizations/${have.id}`, { data: { type: 'appInfoLocalizations', id: have.id, attributes } });
    else await api('POST', '/v1/appInfoLocalizations', { data: { type: 'appInfoLocalizations', attributes: { locale: loc, ...attributes }, relationships: { appInfo: { data: { type: 'appInfos', id: info.id } } } } });
  });
}

let ver = (await api('GET', `/v1/apps/${appId}/appStoreVersions?filter[platform]=IOS&limit=5`)).data.find((v) => ['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED'].includes(v.attributes.appStoreState || v.attributes.appVersionState));
await step(`version ${VERSION}`, async () => {
  const attributes = { versionString: VERSION, copyright: '2026 StudyLim', releaseType: 'AFTER_APPROVAL' };
  if (!ver) {
    ver = (await api('POST', '/v1/appStoreVersions', { data: { type: 'appStoreVersions', attributes: { platform: 'IOS', ...attributes }, relationships: { app: { data: { type: 'apps', id: appId } } } } })).data;
    return 'created';
  }
  await api('PATCH', `/v1/appStoreVersions/${ver.id}`, { data: { type: 'appStoreVersions', id: ver.id, attributes } });
  return 'updated';
});
if (ver) {
  const vLocs = (await api('GET', `/v1/appStoreVersions/${ver.id}/appStoreVersionLocalizations`)).data;
  for (const [loc, x] of Object.entries(L)) {
    await step(`listing ${loc}`, async () => {
      const attributes = { description: x.description, keywords: x.keywords, promotionalText: x.promo, supportUrl: x.support, marketingUrl: x.marketing };
      const have = vLocs.find((l) => l.attributes.locale === loc);
      if (have) await api('PATCH', `/v1/appStoreVersionLocalizations/${have.id}`, { data: { type: 'appStoreVersionLocalizations', id: have.id, attributes } });
      else await api('POST', '/v1/appStoreVersionLocalizations', { data: { type: 'appStoreVersionLocalizations', attributes: { locale: loc, ...attributes }, relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: ver.id } } } } });
    });
  }
  await step('build', async () => {
    const builds = (await api('GET', `/v1/builds?filter[app]=${appId}&sort=-uploadedDate&limit=10`)).data;
    const b = builds.find((x) => x.attributes.processingState === 'VALID');
    if (!b) return `no processed build yet (${builds.map((x) => `${x.attributes.version}:${x.attributes.processingState}`).join(', ') || 'none'})`;
    if (b.attributes.usesNonExemptEncryption == null) await api('PATCH', `/v1/builds/${b.id}`, { data: { type: 'builds', id: b.id, attributes: { usesNonExemptEncryption: false } } }).catch(() => undefined);
    await api('PATCH', `/v1/appStoreVersions/${ver.id}/relationships/build`, { data: { type: 'builds', id: b.id } });
    return `build ${b.attributes.version} attached`;
  });
  await step('review notes and demo user name', async () => {
    const attributes = { demoAccountName: 'appreview@studylim.com', demoAccountRequired: true, notes: NOTES };
    const cur = await api('GET', `/v1/appStoreVersions/${ver.id}/appStoreReviewDetail`).catch(() => ({ data: null }));
    if (cur.data) await api('PATCH', `/v1/appStoreReviewDetails/${cur.data.id}`, { data: { type: 'appStoreReviewDetails', id: cur.data.id, attributes } });
    else await api('POST', '/v1/appStoreReviewDetails', { data: { type: 'appStoreReviewDetails', attributes, relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: ver.id } } } } });
  });
}

await step('price free', async () => {
  const pts = (await api('GET', `/v1/apps/${appId}/appPricePoints?filter[territory]=USA&limit=200`)).data;
  const free = pts.find((p) => Number(p.attributes.customerPrice) === 0);
  if (!free) throw new Error('no free price point');
  await api('POST', '/v1/appPriceSchedules', {
    data: { type: 'appPriceSchedules', relationships: {
      app: { data: { type: 'apps', id: appId } },
      baseTerritory: { data: { type: 'territories', id: 'USA' } },
      manualPrices: { data: [{ type: 'appPrices', id: '${price1}' }] } } },
    included: [{ type: 'appPrices', id: '${price1}', attributes: { startDate: null }, relationships: { appPricePoint: { data: { type: 'appPricePoints', id: free.id } } } }],
  });
});

await step('availability (all countries)', async () => {
  const terr = [];
  let next = '/v1/territories?limit=200';
  while (next) { const j = await api('GET', next.replace('https://api.appstoreconnect.apple.com', '')); terr.push(...j.data); next = j.links?.next; }
  const inc = terr.map((t, i) => ({ type: 'territoryAvailabilities', id: `\${t${i}}`, attributes: { available: true, releaseDate: null, preOrderEnabled: false }, relationships: { territory: { data: { type: 'territories', id: t.id } } } }));
  await api('POST', '/v2/appAvailabilities', {
    data: { type: 'appAvailabilities', attributes: { availableInNewTerritories: true }, relationships: { app: { data: { type: 'apps', id: appId } }, territoryAvailabilities: { data: inc.map((x) => ({ type: x.type, id: x.id })) } } },
    included: inc,
  });
  return `${terr.length} territories`;
});

console.log('\n==== App Store Connect metadata ====');
for (const r of results) console.log(r);
