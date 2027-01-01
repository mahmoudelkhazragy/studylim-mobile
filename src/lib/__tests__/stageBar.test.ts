import { describe, expect, it } from '@jest/globals';
import { LEAD_STAGES, stagesFrom } from '../crm';

describe('stage bar', () => {
  it('puts the current stage first and keeps the others in order', () => {
    expect(stagesFrom('interested').map((s) => s.key)).toEqual(['interested', 'new', 'contacted', 'not_responding', 'qualified', 'converted', 'lost']);
  });
  it('shows every stage when the current one is unknown', () => {
    expect(stagesFrom(null)).toHaveLength(LEAD_STAGES.length);
  });
});
