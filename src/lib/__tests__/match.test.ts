import { describe, expect, it, jest } from '@jest/globals';
jest.mock('../supabase', () => ({ supabase: {} }));
jest.mock('../i18n', () => ({ t: (s: string) => s, lang: 'ar', isRTL: true, loc: () => '', locCols: () => '', tv: (s: string) => s, siteLang: 'ar' }));
jest.mock('../analytics', () => ({ track: () => undefined }));
jest.mock('expo-file-system', () => ({ File: class {} }));
jest.mock('@react-native-async-storage/async-storage', () => ({ __esModule: true, default: {} }));
import { gradePercent } from '../agentPortal';
import type { Program } from '../catalog';
import { pickBest, yearCommission } from '../match';

const p = (id: string, uni: string, price: number, more: object = {}) => ({ id, universities: { id: uni }, language: 'إنجليزي', duration: 4, price, discounted_price: null, cash_price: null, price_currency: 'USD', ...more }) as unknown as Program;
const want = { major: '', degree: 'بكالوريوس', language: null, budget: null, percent: 80 };
describe('the best programmes for a student', () => {
  it('gives eight, one for each university and teaching language, in the order they came', () => expect(pickBest([p('1', 'a', 1), p('2', 'a', 1), p('3', 'a', 1, { language: 'تركي' }), ...['b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'].map((u) => p(u, u, 1))], want).best.map((f) => f.program.id)).toEqual(['1', '3', 'b', 'c', 'd', 'e', 'f', 'g']));
  it('stops a bachelor under 60% in Cyprus, not in Turkey, and not a diploma', () => {
    const cy = p('1', 'a', 1, { universities: { id: 'a', country: 'قبرص الشمالية' } });
    expect(pickBest([cy], { ...want, percent: 55 })).toMatchObject({ best: [], blocked: 'grade' });
    expect(pickBest([cy, p('2', 'b', 1, { universities: { id: 'b', country: 'تركيا' } })], { ...want, percent: 55 }).best.map((f) => f.program.id)).toEqual(['2']);
    expect(pickBest([p('1', 'a', 1)], { ...want, percent: 55, degree: 'دبلوم' }).best).toHaveLength(1);
  });
  it('holds the budget against one year, a scholarship spread over the years with its fees', () => {
    const grant = p('g', 'g', 20000, { price_currency: 'EUR', scholarship_programs: [{ scholarships: { id: 's', is_active: true, original_price: 9000, discounted_price: 4000, currency: 'EUR', tags: ['annual_fee:890'] } }] });
    const r = pickBest([grant, p('x', 'x', 5000), p('y', 'y', 4000)], { ...want, budget: 3000 });
    expect(r.best.map((f) => f.program.id)).toEqual(['g']);
    expect(r.best[0].perYear).toBe(1890);
    expect(r.overBudget).toMatchObject({ count: 2, from: { program: { id: 'y' } } });
  });
  it('works out a commission on one paid year', () => { expect(yearCommission(4000, 15)).toBe(600); expect(yearCommission(null, 15)).toBeNull(); expect(yearCommission(4000, null)).toBeNull(); });
  it('says in which languages the major is taught', () => expect(pickBest([p('1', 'a', 1, { language: 'تركي' })], { ...want, language: 'إنجليزي' }).otherLanguages).toEqual(['تركي']));
  it('reads a grade as it is written', () => { expect(gradePercent('85%')).toBe(85); expect(gradePercent('387 / 410')).toBe(94.4); expect(gradePercent('3.2 / 4')).toBeNull(); expect(gradePercent('3.2')).toBeNull(); });
});
