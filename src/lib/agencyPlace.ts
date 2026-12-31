import type { Href } from 'expo-router';

/** Where a notification takes an agency: its application, its student, its wallet or its contracts. */
export function agencyPlace(p: Record<string, unknown> | null | undefined): Href {
  const s = (k: string) => (typeof p?.[k] === 'string' && p[k] ? String(p[k]) : '');
  if (s('application_id')) return `/agent-app/${s('application_id')}` as Href;
  if (s('agent_student_id')) return `/agent-student/${s('agent_student_id')}` as Href;
  if (s('kind') === 'agent_contract') return '/agent-contract';
  if (s('kind') === 'agent_payout') return '/agent-wallet' as Href;
  return s('type') === 'agency_approved' ? '/' : ('/agent-news' as Href);
}
