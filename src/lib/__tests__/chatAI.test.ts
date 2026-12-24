import { describe, expect, it, jest } from '@jest/globals';
jest.mock('../supabase', () => ({ supabase: {} }));
import { customerLang, isArabicText, needsArabic, summarySlots } from '../chatAI';

describe('chat translation helpers', () => {
  it('detects which customer messages need Arabic', () => {
    expect(needsArabic('Hello, how much is dentistry?')).toBe(true);
    expect(needsArabic('سلام، هزینه رشته پزشکی چقدر است؟')).toBe(true); // Persian
    expect(needsArabic('السلام عليكم، كم سعر الطب؟')).toBe(false);
    expect(needsArabic('👍')).toBe(false);
    expect(isArabicText('أهلاً بيك')).toBe(true);
  });
  it('picks the customer language', () => {
    expect(customerLang('Arabic', 'en')).toBe('en');
    expect(customerLang('Turkmen')).toBe('tk');
    expect(customerLang('Turkish')).toBe('tr');
    expect(customerLang(null)).toBeNull();
  });
  it('keeps only known summary facts', () => {
    expect(summarySlots({ major: 'Dentistry', grade: 'unknown', passport: 'true' })).toEqual([
      { label: 'التخصص', value: 'Dentistry' }, { label: 'الجواز', value: 'نعم' },
    ]);
  });
});
