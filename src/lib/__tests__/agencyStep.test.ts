import { describe, expect, it, jest } from '@jest/globals';
import { readFileSync, readdirSync } from 'fs';
jest.mock('../i18n', () => ({ t: (s: string) => s }));
import { inGroup, missingPapers, nextStep } from '../agencyStep';
import { STRINGS } from '../strings';

describe('whose turn it is', () => {
  it('missing papers wait for the agency', () => expect(nextStep('missing_documents')).toMatchObject({ who: 'you', action: 'papers' }));
  it('a new application waits for us, one at the university for the university', () => {
    expect(nextStep('submitted').who).toBe('us');
    expect(nextStep('under_university_review').who).toBe('university');
  });
  it('an unpaid amount waits for the agency, never on an application that is over', () => {
    const p = { amount: 500, status: 'pending' };
    expect(nextStep('under_university_review', p).who).toBe('you');
    expect(nextStep('under_university_review', { ...p, status: 'paid' }).who).toBe('university');
    expect(nextStep('closed', p).who).toBe('done');
    expect(nextStep('registration', p).who).toBe('done');
  });
});

describe('the filters of the students list', () => {
  const s = { apps: 2, stage: 'submitted', stages: ['submitted', 'missing_documents'] };
  it('finds the waiting application behind a newer one', () => { expect(inGroup(s, 'you')).toBe(true); expect(inGroup(s, 'working')).toBe(true); });
  it("takes the server's word when it gives one", () => expect(inGroup({ ...s, needs: false }, 'you')).toBe(false));
  it('a student without applications, and one whose applications all ended', () => {
    expect(inGroup({ apps: 0, stage: null }, 'none')).toBe(true);
    expect(inGroup({ apps: 1, stage: 'rejected' }, 'over')).toBe(true);
    expect(inGroup({ apps: 0, stage: null }, 'over')).toBe(false);
  });
});

it('a paper sent back counts as missing, an older name of it does not', () => {
  expect(missingPapers([{ type: 'passport', status: 'rejected' }, { type: 'certificate' }, { type: 'transcript', status: 'approved' }, { type: 'photo' }])).toEqual(['passport']);
});

it('every sentence of the agency screens is translated', () => {
  const root = `${__dirname}/../..`;
  const files = ['lib/agencyStep.ts', 'components/AgencyBlocks.tsx', 'app/agent-wallet.tsx', 'app/agent-app/[id].tsx', 'app/agent-student/new.tsx', 'app/agent-student/[id].tsx', ...readdirSync(`${root}/app/(agent)`).map((f) => `app/(agent)/${f}`)];
  const missing = files.flatMap((f) => [...readFileSync(`${root}/${f}`, 'utf8').matchAll(/(?:\bt\(|(?:label|title|hint): )'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1])).filter((k) => /[\u0600-\u06ff]/.test(k) && !STRINGS[k]);
  expect(missing).toEqual([]);
});
