import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { ActionSheetIOS, Alert, Linking, Platform } from 'react-native';
import { t } from './i18n';

export type PickedFile = { uri: string; name: string; mimeType?: string | null; size?: number | null };

/** Let the student choose: photo library, camera, or a file (PDF) from Files. */
function chooseSource(): Promise<'library' | 'camera' | 'files' | null> {
  return new Promise((resolve) => {
    const opts = [t('صورة من الألبوم'), t('تصوير بالكاميرا'), t('ملف PDF أو من الملفات'), t('إلغاء')];
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions({ options: opts, cancelButtonIndex: 3 }, (i) => resolve((['library', 'camera', 'files', null] as const)[i] ?? null));
    } else {
      Alert.alert(t('ارفع المستند'), undefined, [
        { text: opts[0], onPress: () => resolve('library') },
        { text: opts[1], onPress: () => resolve('camera') },
        { text: opts[2], onPress: () => resolve('files') },
        { text: opts[3], style: 'cancel', onPress: () => resolve(null) },
      ], { cancelable: true, onDismiss: () => resolve(null) });
    }
  });
}

/** One picture or PDF from the student: camera, photos or files. */
export async function pickFile(): Promise<PickedFile | null> {
  const src = Platform.OS === 'web' ? 'files' : await chooseSource();
  if (!src) return null;
  if (src === 'files') {
    const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true, multiple: false });
    return r.canceled || !r.assets?.[0] ? null : r.assets[0];
  }
  const perm = src === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    Alert.alert(t('محتاجين إذن'), src === 'camera' ? t('اسمح للتطبيق باستخدام الكاميرا من الإعدادات عشان تصوّر المستند.') : t('اسمح للتطبيق بالوصول للصور من الإعدادات عشان تختار المستند.'), [
      { text: t('إلغاء'), style: 'cancel' }, { text: t('الإعدادات'), onPress: () => Linking.openSettings() },
    ]);
    return null;
  }
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8, allowsEditing: false };
  const r = src === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0];
  const m = a.mimeType && /png|webp/.test(a.mimeType) ? a.mimeType : 'image/jpeg';
  const ext = m === 'image/png' ? 'png' : m === 'image/webp' ? 'webp' : 'jpg';
  return { uri: a.uri, name: `photo-${Date.now()}.${ext}`, mimeType: m, size: a.fileSize ?? null };
}
