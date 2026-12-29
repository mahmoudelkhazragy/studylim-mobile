import { useQuery } from '@tanstack/react-query';
import { findPrograms, programScholarship, useSettled, type Program, type ProgramScholarship } from './catalog';

export interface Want { major: string; degree: string; language: string | null; budget: number | null; percent: number | null }
export interface Fit { program: Program; grant: ProgramScholarship | null; perYear: number | null; currency: string }
export interface MatchResult { best: Fit[]; blocked: 'grade' | null; overBudget: { count: number; from: Fit } | null; otherLanguages: string[]; total: number }

// Only to hold a budget in dollars against a price in euros; the price itself is always shown in its own currency.
const TO_USD: Record<string, number> = { USD: 1, EUR: 1.15 };
/** What one study year costs the student: his scholarship's total over the years with its yearly fees, or the yearly price. */
export function yearCost(p: Program, grant: ProgramScholarship | null): number | null {
  if (grant) return p.duration ? grant.price / p.duration + (grant.annualFee || 0) : null;
  return p.cash_price || p.discounted_price || p.price || null;
}
/** An agency's commission on one paid study year. */
export const yearCommission = (perYear: number | null, rate: number | null | undefined) => (perYear && rate ? (perYear * rate) / 100 : null);
export const fitOf = (program: Program): Fit => {
  const grant = programScholarship(program);
  return { program, grant, perYear: yearCost(program, grant), currency: grant?.currency || program.price_currency || 'USD' };
};
const usd = (f: Fit) => (f.perYear ?? 0) * (TO_USD[f.currency] || 1);

/** The rows come best first (the core universities, a scholarship, the price): one programme for each university
 * in each teaching language (Turkish and English have their own prices), eight in all. */
export function pickBest(rows: Program[], want: Want): MatchResult {
  // Owner rule: below 60% a bachelor's is possible in Turkey, not in North Cyprus.
  const low = want.degree === 'بكالوريوس' && want.percent !== null && want.percent < 60;
  const open = low ? rows.filter((p) => !/قبرص|cyprus/i.test(p.universities?.country ?? '')) : rows;
  const blocked = low && rows.length > 0 && !open.length ? 'grade' as const : null;
  const fits = open.map(fitOf);
  const spoken = want.language ? fits.filter((f) => f.program.language === want.language) : fits;
  const inside = want.budget ? spoken.filter((f) => f.perYear !== null && usd(f) <= want.budget!) : spoken;
  const over = want.budget ? spoken.filter((f) => f.perYear !== null && usd(f) > want.budget!).sort((a, b) => usd(a) - usd(b)) : [];
  const seen = new Set<string>(), best: Fit[] = [];
  if (!blocked) for (const f of inside) {
    const u = `${f.program.universities?.id || f.program.id}|${f.program.language}`;
    if (seen.has(u)) continue;
    seen.add(u); best.push(f);
    if (best.length === 8) break;
  }
  return {
    best, blocked, total: blocked ? 0 : inside.length, overBudget: over.length ? { count: over.length, from: over[0] } : null,
    otherLanguages: want.language && !spoken.length ? [...new Set(fits.map((f) => f.program.language).filter(Boolean) as string[])] : [],
  };
}

export function useBestPrograms(want: Want, on: boolean) {
  const major = useSettled(want.major);
  return useQuery({
    queryKey: ['agent-best', major.trim(), want.degree, want.language, want.budget, want.percent],
    enabled: on, staleTime: 5 * 60_000,
    queryFn: async () => {
      const ask = (language: string | null) => findPrograms({ search: major, country: [], degree: [want.degree], language: language ? [language] : [], maxPrice: null }, 0, 120);
      let rows = await ask(want.language);
      if (!rows.length && want.language) rows = await ask(null);
      return pickBest(rows, want);
    },
  });
}
