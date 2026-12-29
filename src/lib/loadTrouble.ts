import { useCallback, useSyncExternalStore } from 'react';
import { useQueryClient, type Query, type QueryClient } from '@tanstack/react-query';

/** No answer at all, or the server itself in trouble. A refusal ("not yours", "not found") is an answer. */
export function isOutage(e: unknown) {
  const x = e as { message?: string; code?: string; name?: string } | null;
  if (!x) return false;
  if (x.code) return /^(08|53|57|PGRST00)/.test(x.code);
  return /network|failed to fetch|fetch failed|load failed|timed? ?out|abort|gateway|unavailable|internal server|<html|<!doctype|error code: 5/i.test(`${x.name || ''} ${x.message || ''}`);
}

type Seen = Pick<Query, 'state' | 'getObserversCount'>;
/** A question on this screen that never got an answer: it failed, or it waits for the connection to come back. */
export const isStuck = (q: Seen) => q.getObserversCount() > 0 && q.state.data === undefined
  && (q.state.fetchStatus === 'paused' || (q.state.status === 'error' && q.state.fetchStatus === 'idle' && isOutage(q.state.error)));

const stuck = (qc: QueryClient) => qc.getQueryCache().getAll().filter(isStuck);

/** Returns "try again" while something on the screen could not be loaded, otherwise null. */
export function useLoadTrouble(): (() => void) | null {
  const qc = useQueryClient();
  const any = useSyncExternalStore(
    useCallback((cb) => qc.getQueryCache().subscribe(() => queueMicrotask(cb)), [qc]),
    () => stuck(qc).length > 0,
    () => false,
  );
  const retry = useCallback(() => { for (const q of stuck(qc)) void qc.refetchQueries({ queryKey: q.queryKey, exact: true }); }, [qc]);
  return any ? retry : null;
}
