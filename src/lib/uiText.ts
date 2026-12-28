import type { ReactNode } from 'react';
import { Alert } from 'react-native';
import { isAr, lang } from './i18n';
import { STRINGS } from './strings';
import { STAFF } from './stringsStaff';
import { makeTranslator } from './uiMatch';

/**
 * The team's screens are written in Arabic. When the app runs in another language, the text components look every Arabic
 * label up in stringsStaff.ts on the way to the screen, so the screens themselves need no change. A label that is not
 * there stays as it is. Names and messages that people wrote are shown with <T raw>.
 */
const look = (ar: string): string | undefined => {
  // Persian shares the script: a word both languages write alike (مصر، قطر) is already right.
  if (lang === 'fa' && !/[ةىيكأإؤئ]/.test(ar)) return undefined;
  const s = STAFF[ar];
  if (s) return (lang === 'tr' ? s[1] : s[0]) || s[0];
  const p = STRINGS[ar] as Record<string, string> | undefined;
  return p?.[lang] || p?.en;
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
