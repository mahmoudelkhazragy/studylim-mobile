import { unregisterPush } from './push';
import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from './supabase';

type Role = 'staff' | 'agent' | 'none';

interface AuthState {
  ready: boolean;
  session: Session | null;
  userId: string | null;
  email: string | null;
  fullName: string;
  role: Role;
  /** RBAC scope for the inbox: 'all' sees everything, others mostly their own. */
  inboxScope: string;
  roleNames: string[];
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

interface Perm { module_key: string; action: string; scope?: string | null }

async function loadProfile(uid: string) {
  const [perms, profile, agentOwner, agentStaff, roles] = await Promise.all([
    supabase.rpc('rbac_user_permissions', { _user_id: uid }),
    supabase.from('user_profiles').select('full_name').eq('user_id', uid).maybeSingle(),
    supabase.rpc('has_role', { _user_id: uid, _role: 'agent_owner' }),
    supabase.rpc('has_role', { _user_id: uid, _role: 'agent_staff' }),
    supabase.from('rbac_user_roles').select('rbac_roles(name)').eq('user_id', uid),
  ]);
  const list = (perms.data || []) as Perm[];
  const wildcard = list.find((p) => p.module_key === '*');
  const inbox = list.find((p) => p.module_key === 'crm.inbox' && p.action === 'view');
  const isAgent = !!agentOwner.data || !!agentStaff.data;
  const role: Role = list.length > 0 ? 'staff' : isAgent ? 'agent' : 'none';
  const roleNames = ((roles.data || []) as unknown as { rbac_roles: { name: string } | null }[])
    .map((r) => r.rbac_roles?.name)
    .filter(Boolean) as string[];
  return {
    role,
    inboxScope: wildcard ? 'all' : inbox?.scope || 'own',
    fullName: (profile.data as { full_name?: string } | null)?.full_name || '',
    roleNames,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<{ role: Role; inboxScope: string; fullName: string; roleNames: string[] } | null>(null);

  useEffect(() => {
    let alive = true;
    const apply = async (s: Session | null) => {
      setSession(s);
      if (s?.user) {
        try {
          const p = await loadProfile(s.user.id);
          if (alive) setProfile(p);
        } catch {
          if (alive) setProfile({ role: 'none', inboxScope: 'own', fullName: '', roleNames: [] });
        }
      } else {
        setProfile(null);
      }
      if (alive) setReady(true);
    };
    supabase.auth.getSession().then(({ data }) => apply(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'TOKEN_REFRESHED') { setSession(s); return; }
      setReady(false);
      apply(s);
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);

  const value = useMemo<AuthState>(() => ({
    ready,
    session,
    userId: session?.user.id ?? null,
    email: session?.user.email ?? null,
    fullName: profile?.fullName || session?.user.email?.split('@')[0] || '',
    role: profile?.role ?? 'none',
    inboxScope: profile?.inboxScope ?? 'own',
    roleNames: profile?.roleNames ?? [],
    signOut: async () => { await unregisterPush().catch(() => undefined); await supabase.auth.signOut({ scope: 'local' }); }, // this device only: the browser and other phones stay signed in
  }), [ready, session, profile]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}
