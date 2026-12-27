import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Distance for a button or bar at the bottom of a screen: `gap` above the phone's own buttons (Android) or the home line (iPhone). */
export const useBottomSpace = (gap: number) => useSafeAreaInsets().bottom + gap;
