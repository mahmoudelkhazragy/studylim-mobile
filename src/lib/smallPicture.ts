import { SITE } from './public';

/** The light copy of a university's logo or cover, made whenever the website is published (vite-plugin-small-pictures.ts there). */
export const smallPicture = (url?: string | null): string | null => {
  const file = url && /\/uploads\/universities\/([\w-]+)\.\w+$/.exec(url)?.[1];
  return file ? `${SITE}/images/u/${file}.webp` : null;
};
