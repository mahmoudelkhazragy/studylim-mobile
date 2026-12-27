import { describe, expect, it, jest } from '@jest/globals';
jest.mock('../supabase', () => ({ supabase: {} }));
jest.mock('../analytics', () => ({ track: () => undefined }));
jest.mock('../catalog', () => ({ findPrograms: async () => [] }));
jest.mock('../i18n', () => ({ t: (s: string) => s }));
jest.mock('expo-file-system', () => ({ File: class {} }));
import { JOURNEY, journeyIndex, STAGES } from '../agentPortal';
import { STAFF_STAGES } from '../agencyStudents';
jest.mock('../auth', () => ({ useAuth: () => ({}) }));

describe('the line of stages', () => {
  it('payment comes before the final acceptance', () => expect(journeyIndex('payment_confirmed')).toBeLessThan(journeyIndex('final_acceptance')));
  it('an enrolled student stands at the end', () => expect(journeyIndex('registration')).toBe(JOURNEY.length - 1));
  it('waiting for payment keeps the conditional acceptance', () => expect(journeyIndex('payment_pending')).toBe(journeyIndex('conditional_acceptance')));
  it('every stage our team can choose has a name the agency reads', () => { for (const s of STAFF_STAGES) expect(STAGES[s]).toBeTruthy(); });
});
