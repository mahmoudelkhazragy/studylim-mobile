import { useQuery } from '@tanstack/react-query';
import { useAuth } from './auth';
import { supabase } from './supabase';

/**
 * Remote feature switches (table app_feature_flags). A feature can be turned on for testers,
 * a role, or a percentage of users — and off again — without shipping an update.
 * Unknown keys are off. The server decides; the app only reads.
 */
export type FlagKey = 'chat_bot_suggestion' | 'chat_translate' | 'chat_summary' | (string & {});

export function useFlags() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ['flags', session?.user.id ?? 'anon'],
    enabled: !!session,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('app_flags');
      if (error) throw error;
      return (data || {}) as Record<string, boolean>;
    },
  });
}

export function useFlag(key: FlagKey) {
  return !!useFlags().data?.[key];
}
