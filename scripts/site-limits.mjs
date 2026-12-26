// Weekly limits of the public website, on a slow phone. Exit code 1 when a page is over one of them.
import fs from 'node:fs';

const LIMITS = { lcp: 4500, cls: 0.15, kb: 1400 };
const { cold = {} } = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
let bad = 0;
console.log('| Page | Main text, ms | Movement | KB | |\n|---|---|---|---|---|');
for (const [name, p] of Object.entries(cold)) {
  const over = [p.err && 'did not open', !p.lcp && 'empty', p.lcp > LIMITS.lcp && 'slow', p.cls > LIMITS.cls && 'moves', p.kb > LIMITS.kb && 'heavy',
    /غير موجود|حدث خطأ|not found/i.test(String(p.text || '').slice(0, 300)) && 'error page'].filter(Boolean);
  if (over.length) bad++;
  console.log(`| ${name} | ${p.lcp ?? '-'} | ${(p.cls ?? 0).toFixed(3)} | ${p.kb ?? '-'} | ${over.join(', ') || 'ok'} |`);
}
if (!Object.keys(cold).length) bad++;
process.exitCode = bad ? 1 : 0;
