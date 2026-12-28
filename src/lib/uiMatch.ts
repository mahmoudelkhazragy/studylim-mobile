const ARABIC = /[\u0600-\u06FF]/;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Finds the translation of a finished Arabic label. First the whole label, then the templates ("مستني {0} يوم"), whose
 * parts are translated in their turn. Results are remembered, because the same labels are drawn over and over.
 */
export function makeTranslator(look: (ar: string) => string | undefined, keys: string[]) {
  const templates = keys.filter((k) => /\{\d\}/.test(k) && ARABIC.test(k.replace(/\{\d\}/g, '')))
    // the most specific first
    .sort((a, b) => b.replace(/\{\d\}/g, '').length - a.replace(/\{\d\}/g, '').length)
    .map((k) => ({ k, order: [...k.matchAll(/\{(\d)\}/g)].map((m) => Number(m[1])), re: new RegExp(`^${k.split(/\{\d\}/).map(esc).join('([\\s\\S]*?)')}$`) }));
  const seen = new Map<string, string>();
  const one = (text: string, deep: number): string => {
    if (!ARABIC.test(text)) return text;
    const core = text.trim();
    const hit = look(core);
    if (hit) return text.replace(core, () => hit);
    if (deep > 2 || core.length > 400) return text;
    for (const t of templates) {
      const m = core.match(t.re);
      if (!m) continue;
      const out = look(t.k);
      if (!out) continue;
      const args: string[] = [];
      t.order.forEach((n, i) => { args[n] = one(m[i + 1] ?? '', deep + 1); });
      return text.replace(core, () => out.replace(/\{(\d)\}/g, (_, i: string) => args[Number(i)] ?? ''));
    }
    // "مهتم · نرمين": each part by itself
    if (core.includes(' · ')) return core.split(' · ').map((x) => one(x, deep + 1)).join(' · ');
    return text;
  };
  return (text: string): string => {
    const known = seen.get(text);
    if (known !== undefined) return known;
    const out = one(text, 0);
    if (seen.size > 3000) seen.clear();
    seen.set(text, out);
    return out;
  };
}
