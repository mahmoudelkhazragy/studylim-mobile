import { supabase } from './supabase';

export interface AgencyApplication { agency: string; state: 'waiting' | 'rejected' | 'active' | 'suspended'; requested_at: string | null; reason: string | null }
/** The agency this signed-in person registered, or null for somebody who has none. */
export async function agencyApplication(): Promise<AgencyApplication | null> {
  const { data, error } = await supabase.rpc('my_agency_application');
  if (error) throw error;
  return (data ?? null) as AgencyApplication | null;
}
