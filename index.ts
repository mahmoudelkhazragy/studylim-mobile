import 'expo-router/entry';
import { Platform, TurboModuleRegistry, NativeModules } from 'react-native';

// Android home-screen widget: only when this build has the native module (older builds skip it).
if (Platform.OS === 'android' && (TurboModuleRegistry.get('AndroidWidget') || NativeModules.AndroidWidget)) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { registerWidgetTaskHandler } = require('react-native-android-widget') as typeof import('react-native-android-widget');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { widgetTaskHandler } = require('./src/widgets/taskHandler') as typeof import('./src/widgets/taskHandler');
  registerWidgetTaskHandler(widgetTaskHandler);
}
