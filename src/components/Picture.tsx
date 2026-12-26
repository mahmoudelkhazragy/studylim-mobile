import { Image, type ImageProps } from 'expo-image';
import { useState } from 'react';
import { smallPicture } from '@/lib/smallPicture';

/** A picture in a list or a card: the light copy when there is one, the original when there is not. */
export function Picture({ uri, ...rest }: Omit<ImageProps, 'source' | 'onError'> & { uri: string }) {
  const small = smallPicture(uri);
  const [broken, setBroken] = useState<string | null>(null);
  const source = small && broken !== small ? small : uri;
  return <Image {...rest} source={source} recyclingKey={uri} onError={() => { if (small && source === small) setBroken(small); }} />;
}
