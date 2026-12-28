import { describe, expect, it, jest } from '@jest/globals';
jest.mock('../supabase', () => ({ supabase: {} }));
import { filterCount, isFiltered, toggleMany, toggleOne, type InboxFilter } from '../inboxFilter';
import { needsTranslation } from '../chatAI';
import { makeTranslator } from '../uiMatch';

describe('inbox filters', () => {
  it('adds and removes choices, and leaves nothing behind', () => {
    let f: InboxFilter = toggleMany({}, 'country', 'SY');
    f = toggleMany(f, 'country', 'IQ');
    f = toggleOne(f, 'days', 7);
    expect(filterCount(f)).toBe(2);
    f = toggleMany(toggleMany(f, 'country', 'SY'), 'country', 'IQ');
    f = toggleOne(f, 'days', 7);
    expect(f).toEqual({});
  });
  it('does not count the order as a filter, but applies it', () => {
    expect(filterCount({ sort: 'waiting' })).toBe(0);
    expect(isFiltered({ sort: 'waiting' })).toBe(true);
    expect(isFiltered({ sort: undefined })).toBe(false);
  });
});

describe('which messages need a translation', () => {
  it('goes by the reader', () => {
    expect(needsTranslation('How much is it?', 'ar')).toBe(true);
    expect(needsTranslation('كم السعر؟', 'ar')).toBe(false);
    expect(needsTranslation('كم السعر؟', 'tr')).toBe(true);
    expect(needsTranslation('Сколько стоит?', 'en')).toBe(true);
    expect(needsTranslation('Merhaba', 'en')).toBe(false);
    expect(needsTranslation('👍', 'en')).toBe(false);
  });
});

describe('labels in the app language', () => {
  const d: Record<string, string> = { 'مهتم': 'Interested', '⏱ مستني {0}': '⏱ Waiting {0}', '{0} يوم': '{0} days', 'المسؤول الحالي: {0}': 'Handled by: {0}' };
  const tr = makeTranslator((k) => d[k], Object.keys(d));
  it('finds whole labels, templates and the parts inside them', () => {
    expect(tr(' مهتم ')).toBe(' Interested ');
    expect(tr('⏱ مستني 3 يوم')).toBe('⏱ Waiting 3 days');
    expect(tr('المسؤول الحالي: نرمين')).toBe('Handled by: نرمين');
    expect(tr('مهتم · نرمين')).toBe('Interested · نرمين');
    expect(tr('كلام مش متترجم')).toBe('كلام مش متترجم');
  });
});
