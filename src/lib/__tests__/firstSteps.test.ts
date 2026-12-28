import { describe, expect, it, jest } from '@jest/globals';
jest.mock('../supabase', () => ({ supabase: {} }));
jest.mock('../analytics', () => ({ track: () => undefined }));
jest.mock('../catalog', () => ({ findPrograms: async () => [] }));
jest.mock('../i18n', () => ({ t: (s: string) => s }));
jest.mock('expo-file-system', () => ({ File: class {} }));
import { firstSteps } from '../agentPortal';

const fresh = { logo: null, students: 0, applications: 0, signed: false, canSign: true };
describe('the first steps of a new agency', () => {
  it('shows them in order, and points at the first one left', () => {
    expect(firstSteps(fresh)?.steps.map((x) => x.key)).toEqual(['logo', 'contract', 'student', 'application']);
    expect(firstSteps(fresh)?.next).toBe('logo');
    expect(firstSteps({ ...fresh, logo: 'a/logo.png', students: 1 })?.next).toBe('contract');
  });
  it('leaves the contract out when there is none to sign', () => expect(firstSteps({ ...fresh, canSign: false })?.steps).toHaveLength(3));
  it('goes away when everything is done', () => expect(firstSteps({ logo: 'x', students: 1, applications: 1, signed: true, canSign: true })).toBeNull());
});
