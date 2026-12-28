import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import QRCode from 'qrcode';
import { Platform } from 'react-native';
import { isPostgraduate, programScholarship, type Program, type Scholarship } from './catalog';
import { lang, loc, tv } from './i18n';
import { WHATSAPP } from './public';
import { MAX_IN_LINK, offerLink } from './shared/offerLink';
import { offerDocument, offerFileName, IOS_PAPER, OFFER_PAGE, type OfferItem, type OfferLang } from './shared/offerSheet';

export interface OfferAgent { name: string; logo?: string | null; phone?: string | null; email?: string | null }

/** The QR code as a drawing inside the page: no picture to download. */
const qrData = (value: string) => {
  const m = QRCode.create(value, { errorCorrectionLevel: 'M' }).modules;
  let d = '';
  for (let r = 0; r < m.size; r++) for (let c = 0; c < m.size; c++) if (m.get(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${m.size} ${m.size}" shape-rendering="crispEdges"><path fill="#0F2A33" d="${d}"/></svg>`)}`;
};

const fromProgram = (p: Program): OfferItem => {
  const s = programScholarship(p), u = p.universities as (Program['universities'] & { internal_priority?: string | null }) | null;
  return {
    name: loc(p, 'name'), university: loc(u, 'name'), city: tv(u?.city), degree: tv(p.degree), language: tv(p.language), years: p.duration, logo: u?.logo_url, priority: u?.internal_priority,
    whole: isPostgraduate(p.degree), currency: p.price_currency, price: p.price, discounted: p.discounted_price, cash: p.cash_price, prepFee: p.prep_school_fee, deposit: p.deposit_fee,
    scholarship: s ? { price: s.price, original: s.original, currency: s.currency, annualFee: s.annualFee, allInclusive: s.allInclusive } : null,
  };
};
const fromScholarship = (x: Scholarship): OfferItem => {
  const tags = x.tags || [], fee = tags.map((k) => /^annual_fee:(\d+)$/.exec(k)?.[1]).find(Boolean);
  return {
    name: loc(x, 'title'), university: loc(x.universities, 'name'), degree: tv(x.degree), language: tv(x.language), logo: x.universities?.logo_url, priority: (x.universities as { internal_priority?: string | null } | null)?.internal_priority, currency: x.currency, deadline: x.deadline,
    scholarship: x.discounted_price ? { price: x.discounted_price, original: x.original_price, currency: x.currency, annualFee: fee ? Number(fee) : null, allInclusive: tags.includes('all_inclusive') } : null,
  };
};

/** The same offer document as the website's, printed by the phone. An agent's document has his name and no agent price. */
export async function makeOfferPdf(programs: Program[], scholarships: Scholarship[], student?: string, agent?: OfferAgent | null): Promise<{ uri: string; name: string }> {
  const items = [...programs.map(fromProgram), ...scholarships.map(fromScholarship)];
  const names = new Set(programs.map((p) => loc(p, 'name')));
  const digits = (agent?.phone || '').replace(/\D/g, '');
  // The code that opens the offer online holds a limited number of programmes; a longer offer opens our WhatsApp instead.
  const online = !agent && programs.length > 0 && programs.length <= MAX_IN_LINK;
  const opens = agent ? (digits.length > 7 ? `https://wa.me/${digits}` : '') : programs.length > MAX_IN_LINK ? `https://wa.me/${WHATSAPP}` : programs.length ? offerLink(programs.map((p) => p.id), lang) : `https://studylim.com/${lang}/scholarships`;
  const head = { lang: lang as OfferLang, student, subject: names.size === 1 ? [...names][0] : '', kind: programs.length ? 'programs' as const : 'scholarships' as const };
  const html = offerDocument({
    ...head, items, qr: opens ? qrData(opens) : null, qrOpens: agent || (programs.length > 0 && !online) ? 'whatsapp' : 'offer',
    reference: `${agent ? 'AG' : 'SL'}-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`,
    brand: agent ? { name: agent.name, logo: agent.logo?.startsWith('http') ? agent.logo : null, phone: agent.phone, email: agent.email }
      : { name: 'StudyLim', logo: 'https://studylim.com/logo-horizontal.png?v=2', phone: `+${WHATSAPP}`, email: 'info@studylim.com', site: 'studylim.com' },
  });
  const { uri } = await Print.printToFileAsync({ html, ...(Platform.OS === 'ios' ? IOS_PAPER : OFFER_PAGE), margins: { top: 0, bottom: 0, left: 0, right: 0 } });
  const name = offerFileName(head);
  try {
    // A readable name in the share sheet: "عرض طب الأسنان - أحمد.pdf".
    const to = new File(Paths.cache, name);
    if (to.exists) to.delete();
    await new File(uri).copy(to);
    return { uri: to.uri, name };
  } catch { return { uri, name }; }
}
