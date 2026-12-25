import { useQuery } from '@tanstack/react-query';
import { supabase } from './supabase';

export interface TimelineEvent { at: string; kind: 'whatsapp' | 'email' | 'task' | 'activity' | 'stage' | 'campaign' | 'note' | 'application'; direction: 'inbound' | 'outbound' | null; title: string | null; body: string | null; ref_id: string | null }

/** Everything that happened with a customer or an agency, newest first: WhatsApp, email, tasks, stage changes, campaigns, applications. */
export function useTimeline(target: { lead?: string; agent?: string }, limit = 80) {
  return useQuery({
    queryKey: ['timeline', target.lead ?? null, target.agent ?? null, limit],
    enabled: !!(target.lead || target.agent),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_contact_timeline', { p_lead: target.lead ?? null, p_agent: target.agent ?? null, p_limit: limit });
      if (error) throw error;
      return (data || []) as TimelineEvent[];
    },
  });
}
