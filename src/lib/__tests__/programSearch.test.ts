import { describe, expect, it } from '@jest/globals';
import { readSearch, universityFits } from '../majorSearch';
import { programTexts } from '../shared/programText';

const lists = {
  departments: ['طب الأسنان', 'الطب', 'هندسة الحاسوب', 'الصيدلة'], synonyms: [],
  universities: [
    { id: 'b', slug: 'biruni-university', name: 'جامعة البيروني', name_en: 'Biruni University', name_tr: 'Biruni Üniversitesi', city: 'اسطنبول', country_slug: 'turkey' },
    { id: 'n', slug: 'near-east-university', name: 'جامعة الشرق الأدنى', name_en: 'Near East University', name_tr: 'Yakın Doğu Üniversitesi', city: 'نيقوسيا', country_slug: 'north-cyprus' },
  ],
} as unknown as Parameters<typeof readSearch>[1];

describe('one search box', () => {
  it('reads the major, the language and the university from one text', () => {
    const m = readSearch('اسنان تركي البيروني', lists);
    expect(m.departments).toEqual(['طب الأسنان']);
    expect(m.universityIds).toEqual(['b']);
    expect(m.languages.length).toBeGreaterThan(0);
  });
  it('finds a university in another spelling', () => {
    expect(universityFits(lists.universities[0], 'بيروني')).toBe(true);
    expect(universityFits(lists.universities[0], 'biruni')).toBe(true);
    expect(universityFits(lists.universities[1], 'biruni')).toBe(false);
  });
});

it('old prices written in a text are not shown', () => {
  const x = programTexts({ hero_summary: 'برنامج يدرس الأسنان خمس سنوات. الرسوم 9000 دولار في السنة.' }, 2027);
  expect(x.hero_summary).toBe('برنامج يدرس الأسنان خمس سنوات.');
});
