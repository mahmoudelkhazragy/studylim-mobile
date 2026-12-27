import { describe, expect, it, jest } from '@jest/globals';
jest.mock('../supabase', () => ({ supabase: {} }));
jest.mock('../auth', () => ({ useAuth: () => ({}) }));
jest.mock('expo-file-system', () => ({ File: class {} }));
import { filePlace, matches, missingNote, searchStudents, stageAfterLetter, toStudent, type RawStudent } from '../agencyStudents';

const app = (id: string, stage: string, day: string, more = {}) => ({ id, stage, created_at: `2026-12-${day}`, stage_updated_at: null, required_payment_amount: null, payment_status: null, ...more });
const raw = (more: Partial<RawStudent>): RawStudent => ({ id: 's', name: 'أحمد علي', nationality: 'سوري', phone: '+963 955 123 456', created_at: '2026-12-01', agent_id: 'a', agent: { name: 'BAYAN' }, apps: [], docs: [], ...more });

describe('students of the agencies', () => {
  it('shows the open application first, not the closed one', () => {
    const s = toStudent(raw({ apps: [app('1', 'closed', '20'), app('2', 'submitted', '10')] }), new Map());
    expect(s.stage).toBe('submitted');
    expect(s.at).toBe('2026-12-20');
  });
  it('knows what waits for us', () => {
    const s = toStudent(raw({ apps: [app('1', 'missing_documents', '10', { required_payment_amount: 500, payment_status: 'pending' })], docs: [
      { doc_type: 'passport', status: 'uploaded', is_current: true, created_at: '2026-12-02' }, { doc_type: 'diploma', status: 'approved', is_current: true, created_at: '2026-12-02' },
      { doc_type: 'conditional_acceptance', status: 'uploaded', is_current: true, created_at: '2026-12-02' }, { doc_type: 'passport', status: null, is_current: false, created_at: '2026-12-02' }] }), new Map([['1', 'agent']]));
    expect(s).toMatchObject({ missing: true, payment: true, docs: 1, waiting: true });
    expect(matches(s, 'none')).toBe(false);
    expect(matches(toStudent(raw({}), new Map()), 'none')).toBe(true);
  });
  it('a closed application asks for nothing', () => expect(toStudent(raw({ apps: [app('1', 'closed', '10', { required_payment_amount: 500 })] }), new Map()).payment).toBe(false));
  it('finds by name in any spelling, by agency and by number', () => {
    const rows = [toStudent(raw({}), new Map())];
    for (const q of ['احمد', 'bayan', '0955123', '955123']) expect(searchStudents(rows, q.replace(/^0/, '')).length).toBe(1);
    expect(searchStudents(rows, 'محمود').length).toBe(0);
  });
  it('finds the file behind both kinds of address', () => {
    expect(filePlace('https://x.supabase.co/storage/v1/object/public/deal-documents/application/1/a%20b.pdf')).toEqual({ bucket: 'deal-documents', path: 'application/1/a b.pdf' });
    expect(filePlace('agent/student/passport.jpg')).toEqual({ bucket: 'agent-documents', path: 'agent/student/passport.jpg' });
    expect(filePlace('https://example.com/a.pdf')).toBeNull();
  });
  it('a letter never moves an application back', () => {
    expect(stageAfterLetter('conditional_acceptance', 'submitted_to_university')).toBe('conditional_acceptance');
    expect(stageAfterLetter('conditional_acceptance', 'payment_confirmed')).toBeNull();
    expect(stageAfterLetter('final_acceptance', 'payment_confirmed')).toBe('final_acceptance');
    expect(stageAfterLetter('final_acceptance', 'closed')).toBeNull();
  });
  it('tells the agency which papers', () => expect(missingNote(['جواز السفر', 'كشف الدرجات'], ' مترجمة ')).toBe('مطلوب: جواز السفر، كشف الدرجات\nمترجمة'));
});
