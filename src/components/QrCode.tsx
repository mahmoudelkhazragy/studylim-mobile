import QRCode from 'qrcode';
import { memo, useMemo } from 'react';
import { View } from 'react-native';

/** QR drawn with plain views, so it works over an OTA update (no native SVG module needed). */
export const QrCode = memo(function QrCode({ value, size = 200, color = '#000', bg = '#fff' }: { value: string; size?: number; color?: string; bg?: string }) {
  const rows = useMemo(() => {
    const m = QRCode.create(value, { errorCorrectionLevel: 'M' }).modules;
    const out: boolean[][] = [];
    for (let r = 0; r < m.size; r++) {
      const row: boolean[] = [];
      for (let c = 0; c < m.size; c++) row.push(!!m.get(r, c));
      out.push(row);
    }
    return out;
  }, [value]);
  const quiet = 2;
  const cell = Math.floor(size / (rows.length + quiet * 2));
  return (
    <View style={{ backgroundColor: bg, padding: cell * quiet, alignSelf: 'center', direction: 'ltr' }}>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row' }}>
          {row.map((on, c) => <View key={c} style={{ width: cell, height: cell, backgroundColor: on ? color : bg }} />)}
        </View>
      ))}
    </View>
  );
});
