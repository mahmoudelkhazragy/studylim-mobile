import { describe, expect, it, jest } from '@jest/globals';
jest.mock('../supabase', () => ({ supabase: {} }));
import { cleanPaper, mergePapers, percentOf, sameName } from '../papers';

describe('reading a student from his papers', () => {
  it('gives a percent only for marks that have one', () => {
    expect(percentOf('387', '410')).toBe(94.4);
    expect(percentOf('88,5', '100')).toBe(88.5);
    expect(percentOf('3.2', '4')).toBeNull();
    expect(percentOf('95', undefined)).toBeNull();
    expect(percentOf('410', '100')).toBeNull();
  });
  it('drops what is not a real value', () => expect(cleanPaper('```json\n{"kind":"passport","full_name":"ALI OMAR","nationality":"unknown","date_of_birth":"2007","grade":90}\n```')).toEqual({ kind: 'passport', full_name: 'ALI OMAR', grade: '90' }));
  it('takes the person from the passport and the grade from the certificate', () => {
    const { form, warnings } = mergePapers([{ kind: 'diploma', full_name: 'Ahmad Ali Hassan', grade: '387', grade_max: '410' }, { kind: 'passport', full_name: 'AHMED ALI HASSAN', passport_number: 'A1', passport_expiry: '2032-01-01' }], new Date('2026-12-28'));
    expect(form).toEqual({ name: 'AHMED ALI HASSAN', passport_number: 'A1', high_school_gpa: '94.4%' });
    expect(warnings).toEqual([]);
  });
  it('warns about somebody else\'s certificate and a passport that runs out', () => {
    expect(mergePapers([{ kind: 'passport', full_name: 'AHMED ALI HASSAN', passport_expiry: '2027-05-01' }, { kind: 'transcript', full_name: 'Mona Saleh Omar' }], new Date('2026-12-28')).warnings).toEqual(['names_differ', 'passport_expires_soon']);
    expect(mergePapers([{ kind: 'passport', passport_expiry: '2025-05-01' }], new Date('2026-12-28')).warnings).toEqual(['passport_expired']);
  });
  it('knows two spellings of one name', () => { expect(sameName('MOHAMED AHMED ELSAYED', 'Mohammed Ahmad Elsayed')).toBe(true); expect(sameName('X', 'Mona Saleh')).toBe(true); });
});
