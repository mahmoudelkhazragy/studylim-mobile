import { useRef, type ReactNode } from 'react';
import { I18nManager, Platform, ScrollView, type StyleProp, type ViewStyle } from 'react-native';

/** A row of chips that scrolls sideways. On Android a right-to-left row could open in the middle, with its first chip hidden:
 *  until the reader scrolls it, the row is kept at its beginning. */
export function ChipRow({ children, style, gap = 8 }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const touched = useRef(false);
  const toStart = () => { if (Platform.OS === 'android' && I18nManager.isRTL && !touched.current) ref.current?.scrollToEnd({ animated: false }); };
  return (
    <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[{ gap }, style]}
      onContentSizeChange={toStart} onLayout={toStart} onScrollBeginDrag={() => { touched.current = true; }}>
      {children}
    </ScrollView>
  );
}
