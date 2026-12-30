import { useState } from 'react';
import { View } from 'react-native';
import { Icon, T, Tap } from '@/components/ui';
import { t } from '@/lib/i18n';
import { colors } from '@/lib/theme';

/**
 * Renders the site's long-form text (plain paragraphs, "## headings", "**bold**", "• bullets", a little HTML)
 * as native text. Long text is folded with a "read more" toggle.
 */
const clean = (s: string) => s
  .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|li|h\d)>/gi, '\n').replace(/<li>/gi, '• ').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/\r/g, '');

export function RichText({ text, fold = 900 }: { text: string; fold?: number }) {
  const [open, setOpen] = useState(false);
  const body = clean(text).trim();
  if (!body) return null;
  const long = body.length > fold;
  const shown = long && !open ? `${body.slice(0, fold).replace(/\s+\S*$/, '')}…` : body;
  const blocks = shown.split(/\n{2,}|\n(?=#{1,4}\s)|\n(?=[•\-*]\s)/).map((b) => b.trim()).filter(Boolean);
  return (
    <View style={{ gap: 8 }}>
      {blocks.map((b, i) => {
        const heading = /^#{1,4}\s/.test(b) || (b.length < 90 && !/[.!؟?:،]$/.test(b) && !b.includes('\n') && i < blocks.length - 1);
        const bullet = /^[•\-*]\s/.test(b);
        const plain = b.replace(/^#{1,4}\s*/, '').replace(/^(?:[•-]|\*(?!\*))\s*/, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1').replace(/\*\*/g, '');
        if (heading) return <T key={i} w="bold" size={15.5} style={{ marginTop: i ? 6 : 0 }}>{plain}</T>;
        if (bullet) return (
          <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
            <T size={14.5} color={colors.brand}>•</T>
            <T size={14.5} style={{ flex: 1, lineHeight: 24 }} selectable>{plain}</T>
          </View>
        );
        return <T key={i} size={14.5} style={{ lineHeight: 24 }} selectable>{plain}</T>;
      })}
      {long ? (
        <Tap onPress={() => setOpen(!open)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <T w="semibold" color={colors.brand}>{open ? t('عرض أقل') : t('اقرأ المزيد')}</T>
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.brand} />
        </Tap>
      ) : null}
    </View>
  );
}

export function FaqList({ items }: { items: { q: string; a: string }[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  if (!items.length) return null;
  return (
    <View style={{ gap: 0 }}>
      {items.map((f, i) => (
        <Tap key={i} onPress={() => setOpenIdx(openIdx === i ? null : i)} style={{ paddingVertical: 12, borderBottomWidth: i < items.length - 1 ? 0.5 : 0, borderBottomColor: colors.border, gap: 6 }}>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <T w="semibold" size={14.5} style={{ flex: 1 }}>{f.q}</T>
            <Icon name={openIdx === i ? 'remove' : 'add'} size={18} color={colors.brand} />
          </View>
          {openIdx === i ? <T size={14} color={colors.muted} style={{ lineHeight: 22 }} selectable>{clean(f.a)}</T> : null}
        </Tap>
      ))}
    </View>
  );
}
