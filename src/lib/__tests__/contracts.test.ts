import { describe, expect, it, jest } from '@jest/globals';
jest.mock('../supabase', () => ({ supabase: {} }));
import { fillTemplate, mdToHtml } from '../contracts';

describe('contract rendering', () => {
  it('fills placeholders and renders headings, bold and tables', () => {
    const md = '# 1. الأطراف\n\nالوكالة: {{agency_legal_name}} — الضريبي: {{agency_tax}}\n\n|  |  |\n| --- | --- |\n| **الجامعة** | **النسبة** |\n| بيروني | **25%** |';
    const html = mdToHtml(fillTemplate(md, { agency_legal_name: 'Bayan <Edu>' }));
    expect(html).toContain('<h2>1. الأطراف</h2>');
    expect(html).toContain('Bayan &lt;Edu&gt;');
    expect(html).toContain('الضريبي: —');
    expect(html).toContain('<td><b>25%</b></td>');
    expect(html).not.toContain('---');
  });
});
