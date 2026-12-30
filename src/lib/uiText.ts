import type { ReactNode } from 'react';
import { Alert } from 'react-native';
import { isAr, lang } from './i18n';
import { PAPER_WORDS, SERVICE_WORDS, STAGE_WORDS } from './shared/afterSales';
import { STRINGS } from './strings';
import { STAFF } from './stringsStaff';
import { makeTranslator } from './uiMatch';

/**
 * The team's screens are written in Arabic. When the app runs in another language, the text components look every Arabic
 * label up in stringsStaff.ts on the way to the screen, so the screens themselves need no change. A label that is not
 * there stays as it is. Names and messages that people wrote are shown with <T raw>.
 */
const at = ['en', 'tr', 'ru', 'fa', 'tk', 'uz'].indexOf(lang);
/** The registration station's stages, services and papers carry their own seven languages. */
const STATION: Record<string, Record<string, string>> = Object.fromEntries([STAGE_WORDS, SERVICE_WORDS, PAPER_WORDS].flatMap((m) => Object.values(m)).map((x) => [x.ar, x]));
const look = (ar: string): string | undefined => {
  const s = STAFF[ar];
  if (s) return s[at] || s[0];
  const known = STATION[ar];
  if (known) return known[lang] || known.en;
  const p = STRINGS[ar] as Record<string, string> | undefined;
  if (p?.[lang]) return p[lang];
  // Persian shares the script: a word both languages write alike (مصر، قطر) is already right.
  if (lang === 'fa' && !/[ةىيكأإؤئ]/.test(ar)) return undefined;
  return p?.en;
};
const translate = isAr ? null : makeTranslator(look, Object.keys(STAFF));

export const ui = <S extends string | null | undefined>(text: S): S => (translate && text ? (translate(text) as S) : text);

export function uiNode(node: ReactNode): ReactNode {
  if (!translate) return node;
  if (typeof node === 'string') return translate(node);
  if (Array.isArray(node)) return node.some((x) => typeof x === 'string') ? node.map((x) => (typeof x === 'string' ? translate(x) : x)) : node;
  return node;
}

if (translate) {
  const show = Alert.alert.bind(Alert);
  Alert.alert = (title, message, buttons, options) => show(ui(title), ui(message), buttons?.map((b) => ({ ...b, text: ui(b.text) })), options);
}
