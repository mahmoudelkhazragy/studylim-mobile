import { describe, expect, it } from '@jest/globals';
import { buildOfferMessage, campaignEta } from '../offerText';
import type { AgentOffer } from '../agents';

const offer = (o: Partial<AgentOffer> = {}): AgentOffer => ({
  id: '1', slug: 'final-dentistry', title: 'منحة طب الأسنان', title_en: 'Dentistry scholarship', title_fa: null, title_tr: 'Diş hekimliği bursu',
  university: 'Final International University', university_ar: 'جامعة فاينال الدولية', degree: 'بكالوريوس', country: 'قبرص',
  student_price: 9000, full_price: 125000, agent_price: 8000, custom_price: false, currency: 'EUR',
  url: 'https://studylim.com/ar/scholarships/final-dentistry', ...o,
});

describe('buildOfferMessage', () => {
  it('shows the agent price and hides the student price when asked', () => {
    const msg = buildOfferMessage('ar', 'أحمد', [offer()], false);
    expect(msg).toContain('8,000 €');
    expect(msg).not.toContain('9,000 €');
    expect(msg).toContain('جامعة فاينال الدولية');
  });

  it('includes the student price when asked', () => {
    expect(buildOfferMessage('ar', 'أحمد', [offer()], true)).toContain('9,000 €');
  });

  it('switches the link and texts to the agent language', () => {
    const msg = buildOfferMessage('tr', 'Ali', [offer()], false);
    expect(msg).toContain('Merhaba Ali');
    expect(msg).toContain('Diş hekimliği bursu');
    expect(msg).toContain('studylim.com/tr/scholarships/final-dentistry');
  });

  it('falls back to English titles for Persian when no Persian title exists', () => {
    const msg = buildOfferMessage('fa', 'رضا', [offer()], false);
    expect(msg).toContain('Dentistry scholarship');
    expect(msg).toContain('studylim.com/fa/');
  });

  it('uses the English site for French', () => {
    expect(buildOfferMessage('fr', 'Jean', [offer()], false)).toContain('studylim.com/en/');
  });

  it('never prints NaN for a missing price', () => {
    const msg = buildOfferMessage('en', 'X', [offer({ agent_price: null, full_price: null })], true);
    expect(msg).not.toContain('NaN');
    expect(msg).toContain('—');
  });
});

describe('campaignEta', () => {
  it('counts one message per minute', () => {
    expect(campaignEta(30)).toBe('حوالي 30 دقيقة');
    expect(campaignEta(500)).toBe('حوالي 9 ساعة');
    expect(campaignEta(3000)).toBe('حوالي 3 يوم');
  });
});
