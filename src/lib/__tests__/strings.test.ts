import { describe, expect, it } from '@jest/globals';
import { STRINGS } from '../strings';

describe('agency strings', () => {
  it('merges the agency translations without overriding existing ones', () => {
    expect(STRINGS['فريقي']?.en).toBe('My team');
    expect(STRINGS['اتعمل حساب {0}.\nالإيميل: {1}\nكلمة السر المؤقتة: {2}\nهيغيرها أول ما يدخل.']?.en).toContain('Temporary password');
    expect(STRINGS['الكل']?.en).toBe('All');
  });
});
