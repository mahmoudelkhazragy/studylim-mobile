import { unregisterPush } from './push';
import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { dropDraft } from './studentDraft';
import { SUPABASE_URL, supabase } from './supabase';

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
  /** Asks the server again what this person may open (an agency that has just been approved). */
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

interface Perm { module_key: string; action: string; scope?: string | null }

type Profile = { role: Role; inboxScope: string; fullName: string; roleNames: string[] };
const SESSION_KEY = `sb-${SUPABASE_URL.replace(/^https?:\/\//, '').split('.')[0]}-auth-token`;
const profileKey = (uid: string) => `studylim.profile.v1:${uid}`;
const readJson = async <T,>(key: string): Promise<T | null> => { try { return JSON.parse((await AsyncStorage.getItem(key)) || 'null') as T | null; } catch { return null; } };

async function loadProfile(uid: string): Promise<Profile> {
  const [perms, profile, agentOwner, agentStaff, roles] = await Promise.all([
    supabase.rpc('rbac_user_permissions', { _user_id: uid }),
    supabase.from('user_profiles').select('full_name').eq('user_id', uid).maybeSingle(),
    supabase.rpc('has_role', { _user_id: uid, _role: 'agent_owner' }),
    supabase.rpc('has_role', { _user_id: uid, _role: 'agent_staff' }),
    supabase.from('rbac_user_roles').select('rbac_roles(name)').eq('user_id', uid),
  ]);
  // No connection is not "no role": the caller keeps what it knows.
  const broken = perms.error || agentOwner.error || agentStaff.error;
  if (broken) throw broken;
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
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    let alive = true;
    let settled = false; // the real answer about the session has come
    let shown: string | null = null; // whose app is on the screen
    const show = (s: Session, p: Profile) => { shown = s.user.id; setSession(s); setProfile(p); setReady(true); };

    // Open at once with the person and the role this phone already knows; the server confirms both a moment later.
    // What a person may read or change is decided by the server on every request, never by this copy.
    const opening = (async () => {
      const s = await readJson<Session>(SESSION_KEY);
      const p = s?.user?.id ? await readJson<Profile>(profileKey(s.user.id)) : null;
      if (alive && !settled && s && p) show(s, p);
    })();

    const apply = async (s: Session | null) => {
      settled = true;
      if (!s?.user) { shown = null; setSession(null); setProfile(null); setReady(true); return; }
      const uid = s.user.id;
      setSession(s);
      if (shown !== uid) {
        const known = await readJson<Profile>(profileKey(uid));
        if (!alive) return;
        if (known) show(s, known); else setReady(false);
      }
      try {
        const p = await loadProfile(uid);
        if (!alive) return;
        show(s, p);
        AsyncStorage.setItem(profileKey(uid), JSON.stringify(p)).catch(() => undefined);
      } catch {
        if (alive && shown !== uid) show(s, { role: 'none', inboxScope: 'own', fullName: '', roleNames: [] });
      }
    };
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'TOKEN_REFRESHED') { setSession(s); return; }
      // Not awaited here: the client holds a lock while it tells us, and our own requests wait for that lock.
      setTimeout(async () => {
        await opening;
        // Without a connection an old session cannot be renewed yet. It is still on the phone, so nobody signed out.
        if (event === 'INITIAL_SESSION' && !s && shown && (await readJson<Session>(SESSION_KEY))) return;
        if (alive) void apply(s);
      }, 0);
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
    refresh: async () => {
      const uid = session?.user.id;
      if (!uid) return;
      const p = await loadProfile(uid).catch(() => null);
      if (p) { setProfile(p); AsyncStorage.setItem(profileKey(uid), JSON.stringify(p)).catch(() => undefined); }
    },
    signOut: async () => { await unregisterPush().catch(() => undefined); if (session) { await AsyncStorage.removeItem(profileKey(session.user.id)).catch(() => undefined); await dropDraft(session.user.id).catch(() => undefined); } await supabase.auth.signOut({ scope: 'local' }); }, // this device only: the browser and other phones stay signed in
  }), [ready, session, profile]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}
