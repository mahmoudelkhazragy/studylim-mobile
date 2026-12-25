import { useQuery } from '@tanstack/react-query';
import { useAuth } from './auth';
import { useStaff } from './crmQueries';
import { supabase } from './supabase';

export type Period = 'today' | '7d' | '30d';
export const PERIODS: { key: Period; label: string }[] = [
  { key: 'today', label: 'اليوم' },
  { key: '7d', label: 'آخر ٧ أيام' },
  { key: '30d', label: 'آخر ٣٠ يوم' },
];

/** Start of the period in Istanbul time (UTC+3, no DST). */
export function periodStart(p: Period) {
  const ist = new Date(Date.now() + 3 * 3600_000);
  const midnight = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - 3 * 3600_000;
  const days = p === 'today' ? 0 : p === '7d' ? 6 : 29;
  return new Date(midnight - days * 86400_000).toISOString();
}

const count = async (q: PromiseLike<{ count: number | null }>) => (await q).count || 0;
const head = { count: 'exact' as const, head: true };
const OPEN_DEAL = '(lost,rejected,enrolled)';

export interface MyStats {
  openLeads: number; newLeads: number; claimed: number; converted: number; waiting: number; tasksDone: number; overdue: number;
  activities: number; activeDeals: number; wonDeals: number; messagesSent: number;
}

export function useMyStats(period: Period) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['my-stats', period, userId],
    enabled: !!userId,
    queryFn: async (): Promise<MyStats> => {
      const since = periodStart(period);
      const me = userId!;
      const nowIso = new Date().toISOString();
      const [openLeads, newLeads, claimed, converted, waiting, tasksDone, overdue, activities, activeDeals, wonDeals, messagesSent] = await Promise.all([
        count(supabase.from('leads').select('id', head).eq('assigned_to', me).is('merged_into', null).is('deleted_at', null).not('status', 'in', '(converted,lost)')),
        count(supabase.from('leads').select('id', head).eq('assigned_to', me).gte('created_at', since)),
        count(supabase.from('crm_activities').select('id', head).eq('created_by', me).eq('type', 'assigned').gte('created_at', since)),
        count(supabase.from('leads').select('id', head).eq('assigned_to', me).eq('status', 'converted').gte('updated_at', since)),
        count(supabase.from('inbox_conversations').select('id', head).eq('assignee_id', me).gt('unread_count', 0).neq('status', 'closed')),
        count(supabase.from('crm_tasks').select('id', head).eq('completed_by', me).gte('completed_at', since)),
        count(supabase.from('crm_tasks').select('id', head).eq('assigned_to', me).in('status', ['open', 'in_progress']).lt('due_date', nowIso)),
        count(supabase.from('crm_activities').select('id', head).eq('created_by', me).in('type', ['call_logged', 'whatsapp_sent', 'note']).gte('created_at', since)),
        count(supabase.from('crm_deals').select('id', head).eq('assigned_to', me).not('stage', 'in', OPEN_DEAL)),
        count(supabase.from('crm_deals').select('id', head).eq('assigned_to', me).in('stage', ['accepted', 'enrolled', 'tuition_paid']).gte('updated_at', since)),
        count(supabase.from('inbox_messages').select('id', head).eq('sender_id', me).eq('is_private', false).gte('created_at', since)),
      ]);
      return { openLeads, newLeads, claimed, converted, waiting, tasksDone, overdue, activities, activeDeals, wonDeals, messagesSent };
    },
  });
}

export interface TeamRow { id: string; name: string; openLeads: number; waiting: number; overdue: number; newLeads: number; converted: number }
export interface TeamStats { unassignedLeads: number; unassignedConvs: number; waitingLong: number; rows: TeamRow[] }

/** Manager view: workload per person + what nobody owns yet. RLS decides what each viewer can count. */
export function useTeamStats(period: Period, enabled: boolean) {
  const { data: staff = [] } = useStaff();
  return useQuery({
    queryKey: ['team-stats', period, staff.map((s) => s.id).join(',')],
    enabled: enabled && staff.length > 0,
    queryFn: async (): Promise<TeamStats> => {
      const since = periodStart(period);
      const nowIso = new Date().toISOString();
      const halfHourAgo = new Date(Date.now() - 30 * 60_000).toISOString();
      const [unassignedLeads, unassignedConvs, waitingLong] = await Promise.all([
        count(supabase.from('leads').select('id', head).is('assigned_to', null).is('merged_into', null).is('deleted_at', null).not('status', 'in', '(converted,lost)')),
        count(supabase.from('inbox_conversations').select('id', head).is('assignee_id', null).neq('status', 'closed').or('entity_type.is.null,entity_type.neq.agency')),
        count(supabase.from('inbox_conversations').select('id', head).gt('unread_count', 0).neq('status', 'closed').lt('last_message_at', halfHourAgo).gte('last_message_at', since)),
      ]);
      const rows = await Promise.all(staff.map(async (m) => {
        const [openLeads, waiting, overdue, newLeads, converted] = await Promise.all([
          count(supabase.from('leads').select('id', head).eq('assigned_to', m.id).is('merged_into', null).is('deleted_at', null).not('status', 'in', '(converted,lost)')),
          count(supabase.from('inbox_conversations').select('id', head).eq('assignee_id', m.id).gt('unread_count', 0).neq('status', 'closed')),
          count(supabase.from('crm_tasks').select('id', head).eq('assigned_to', m.id).in('status', ['open', 'in_progress']).lt('due_date', nowIso)),
          count(supabase.from('leads').select('id', head).eq('assigned_to', m.id).gte('created_at', since)),
          count(supabase.from('leads').select('id', head).eq('assigned_to', m.id).eq('status', 'converted').gte('updated_at', since)),
        ]);
        return { id: m.id, name: m.name, openLeads, waiting, overdue, newLeads, converted };
      }));
      rows.sort((a, b) => b.waiting - a.waiting || b.openLeads - a.openLeads);
      return { unassignedLeads, unassignedConvs, waitingLong, rows };
    },
  });
}

/** Today: last seen in the app, replies sent, average minutes from a customer message to the reply. */
export function useTeamLive(enabled: boolean) {
  return useQuery({
    queryKey: ['team-live'],
    enabled,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_team_live');
      if (error) throw error;
      return (data || {}) as Record<string, { last_seen: string | null; replies: number; avg_min: number | null }>;
    },
  });
}
