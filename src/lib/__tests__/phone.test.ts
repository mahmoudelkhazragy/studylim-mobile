import { describe, expect, it, jest } from '@jest/globals';
jest.mock('../i18n', () => ({ isAr: true, lang: 'ar', t: (s: string) => s }));
import { digitsOnly, realPhone, initials } from '../format';

describe('phone helpers', () => {
  it('keeps digits only', () => {
    expect(digitsOnly('+90 (555) 000-11 22')).toBe('905550001122');
    expect(digitsOnly(null)).toBe('');
  });
  it('accepts real phone lengths only', () => {
    expect(realPhone('+90 555 000 11 22')).toBe('905550001122');
    expect(realPhone('12345')).toBe('');
    expect(realPhone('1234567890123456')).toBe('');
  });
  it('makes initials', () => {
    expect(initials('Ahmed Ali').length).toBeGreaterThan(0);
  });
});
