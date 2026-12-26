/** An offer as an address: the first eight letters of each programme's id. The page shows today's prices. */
export const MAX_IN_LINK = 20;
export const offerLink = (ids: string[], lang: string, site = 'https://studylim.com') =>
  `${site}/${lang}/apply/my-offer?p=${ids.slice(0, MAX_IN_LINK).map((id) => id.replace(/-/g, '').slice(0, 8)).join('.')}`;

/** The PostgREST filter that finds those programmes, or null when the address holds none. */
export const offerFilter = (p: string | null): string | null => {
  const parts = (p || '').toLowerCase().split('.').filter((x) => /^[0-9a-f]{8}$/.test(x)).slice(0, MAX_IN_LINK);
  return parts.length ? parts.map((x) => `and(id.gte.${x}-0000-0000-0000-000000000000,id.lte.${x}-ffff-ffff-ffff-ffffffffffff)`).join(',') : null;
};
