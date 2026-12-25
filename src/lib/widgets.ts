import { Platform, TurboModuleRegistry, NativeModules } from 'react-native';
import { loadSummary } from '@/widgets/summary';

const APP_GROUP = 'group.com.studylim.app';

/** True only in builds that include the Android widget module (older builds simply skip). */
export const hasAndroidWidget = () => Platform.OS === 'android' && !!(TurboModuleRegistry.get('AndroidWidget') || NativeModules.AndroidWidget);

/** Push fresh numbers to the home-screen widget (both platforms). Safe on builds without widgets. */
export async function refreshWidgets() {
  try {
    const s = await loadSummary(true);
    if (Platform.OS === 'ios') {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { ExtensionStorage } = require('@bacons/apple-targets') as typeof import('@bacons/apple-targets');
      const store = new ExtensionStorage(APP_GROUP);
      store.set('summary', JSON.stringify(s));
      ExtensionStorage.reloadWidget();
    } else if (hasAndroidWidget()) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { requestWidgetUpdate } = require('react-native-android-widget') as typeof import('react-native-android-widget');
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { InboxWidget } = require('@/widgets/InboxWidget') as typeof import('@/widgets/InboxWidget');
      const React = require('react') as typeof import('react'); // eslint-disable-line @typescript-eslint/no-require-imports
      await requestWidgetUpdate({ widgetName: 'Inbox', renderWidget: () => React.createElement(InboxWidget, { s }) });
    }
  } catch { /* widgets are best-effort */ }
}
