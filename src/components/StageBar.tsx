import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { ChipRow } from '@/components/ChipRow';
import { Icon, T, Tap } from '@/components/ui';
import { stagesFrom, stageOf } from '@/lib/crm';
import { useUpdateLeadStatus } from '@/lib/queries';
import { track } from '@/lib/analytics';
import { colors, radius } from '@/lib/theme';

/** Height the list keeps free above its oldest message, so the bar never covers it. */
export const STAGE_BAR_SPACE = 52;

/** The customer's stage, floating under the chat header: where he is now comes first, one tap moves him, and it can be undone. */
export function StageBar({ leadId, status }: { leadId: string; status: string | null | undefined }) {
  const save = useUpdateLeadStatus(leadId);
  const [undo, setUndo] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const move = (to: string, back: string | null) => {
    Haptics.selectionAsync().catch(() => undefined);
    clearTimeout(timer.current);
    setUndo(back);
    if (back) timer.current = setTimeout(() => setUndo(null), 6000);
    save.mutate(to, {
      onSuccess: () => track('chat_stage_moved', { to, undo: !back }, 'chat'),
      onError: (e) => { setUndo(null); Alert.alert('تعذر نقل المرحلة', e instanceof Error ? e.message : ''); },
    });
  };

  return (
    <View style={s.wrap} pointerEvents="box-none">
      <View style={s.back} pointerEvents="none" />
      {/* a new row for a new stage, so it always opens at the customer's own stage */}
      <ChipRow key={status || 'new'} style={s.row}>
        {stagesFrom(status).map((g) => {
          const active = g.key === status;
          return (
            <Tap
              key={g.key}
              haptic={false}
              disabled={active}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[s.chip, { backgroundColor: active ? g.fg : colors.card, borderColor: active ? g.fg : colors.border }]}
              onPress={() => {
                // A converted customer has an application behind him: that screen makes it.
                if (g.key === 'converted') { router.push(`/convert/${leadId}`); return; }
                move(g.key, status || 'new');
              }}
            >
              {active ? <Icon name="checkmark" size={14} color="#fff" /> : <View style={[s.dot, { backgroundColor: g.fg }]} />}
              <T w={active ? 'semibold' : 'medium'} size={13} color={active ? '#fff' : colors.text} style={s.label}>{g.label}</T>
            </Tap>
          );
        })}
      </ChipRow>
      {undo ? (
        <Tap style={s.undo} onPress={() => move(undo, null)} haptic={false} accessibilityRole="button">
          <Icon name="arrow-undo-outline" size={15} color="#fff" />
          <T w="semibold" size={13} color="#fff" style={s.label}>تراجع</T>
          <T size={12.5} color="#fff" style={s.label}>{stageOf(undo).label}</T>
        </Tap>
      ) : null}
    </View>
  );
}

const shadow = { shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 3 };
const s = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 5 },
  back: { position: 'absolute', top: 0, left: 0, right: 0, height: 52, backgroundColor: colors.chatBg, opacity: 0.94 },
  row: { paddingHorizontal: 12, paddingVertical: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth, ...shadow },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: { lineHeight: 18 },
  undo: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.text, ...shadow },
});
