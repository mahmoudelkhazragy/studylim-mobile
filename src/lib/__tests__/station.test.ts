import { describe, expect, it, jest } from '@jest/globals';
jest.mock('../supabase', () => ({ supabase: {} }));
jest.mock('../auth', () => ({ useAuth: () => ({}) }));
jest.mock('expo-file-system', () => ({ File: class {} }));
import { CASE_STAGES, needsReason, nextStages, staffError } from '../shared/afterSales';
import { istStamp, istToday, monthDays, shiftMonth } from '../station';
import { STAFF } from '../stringsStaff';

describe('station dates are Istanbul dates', () => {
  it('after nine in the evening in London it is already tomorrow', () => { expect(istToday(Date.UTC(2026, 11, 31, 21, 30))).toBe('2027-01-01'); expect(istToday(Date.UTC(2026, 11, 31, 20, 59))).toBe('2026-12-31'); });
  it('an appointment keeps its hour', () => { expect(new Date(istStamp('2027-01-05', '10:30')).toISOString()).toBe('2027-01-05T07:30:00.000Z'); });
  it('months start on the right weekday and roll over the year', () => { const jan = monthDays('2027-01'); expect(jan.filter(Boolean)).toHaveLength(31); expect(jan.indexOf('2027-01-01')).toBe(6); expect(monthDays('2028-02').filter(Boolean)).toHaveLength(29); expect(shiftMonth('2026-12', 1)).toBe('2027-01'); expect(shiftMonth('2027-01', -1)).toBe('2026-12'); });
});
it('every stage leads somewhere known, and the hard ones ask why', () => { for (const s of CASE_STAGES) for (const n of nextStages(s)) expect(CASE_STAGES).toContain(n); expect(needsReason('failed')).toBe(true); expect(staffError(new Error('not_allowed'))).toContain('صلاحيات'); });
it('every staff label has six languages', () => { for (const [k, v] of Object.entries(STAFF)) { expect([k, v.length]).toEqual([k, 6]); for (const x of v) expect(x.trim()).not.toBe(''); } });
