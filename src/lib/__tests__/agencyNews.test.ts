import { describe, expect, it } from '@jest/globals';
import { agencyPlace } from '../agencyPlace';
import { agencyNews } from '../shared/agencyNews';

const stage = (k: string) => (k === 'conditional_acceptance' ? 'Conditional acceptance' : k);
describe('what an agency is told', () => {
  it('says it in the reader’s language', () => {
    expect(agencyNews({ event: 'stage', student: 'Sara', stage: 'conditional_acceptance' }, 'en', stage)).toBe('Sara: Conditional acceptance');
    expect(agencyNews({ event: 'commission', student: 'Sara', amount: 1275, currency: 'USD' }, 'tr', stage)).toBe('Sara: komisyon onaylandı, 1,275 USD');
    expect(agencyNews({ event: 'other' }, 'en', stage)).toBeNull();
  });
  it('opens the agency’s own screens', () => {
    expect(agencyPlace({ application_id: 'a', agent_student_id: 's' })).toBe('/agent-app/a');
    expect(agencyPlace({ agent_student_id: 's' })).toBe('/agent-student/s');
    expect(agencyPlace({ kind: 'agent_contract' })).toBe('/agent-contract');
    expect(agencyPlace({ kind: 'agent_payout' })).toBe('/(agent)/account');
    expect(agencyPlace(undefined)).toBe('/agent-news');
  });
});
