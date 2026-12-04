import { createContext, useContext, useEffect, useState, ReactNode, useMemo, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Session, User } from '@supabase/supabase-js';

export type UserRole = 'super_admin' | 'admin' | 'cliente';

export type AdminScope = 'all' | 'list';

export interface UserProfile {
  user_id: string;
  email: string;
  school_id: string | null;
  role: UserRole;
  /** Para admins: 'all' = vê todas as empresas; 'list' = restrito ao conjunto vinculado. Ignorado para clientes. */
  admin_scope: AdminScope;
  /** IDs adicionais (tabela user_schools) — combinados com school_id formam o conjunto acessível */
  extra_school_ids: string[];
  /** Permissões extras por usuário (tabela user_permissions), ex.: 'ponto_view'. */
  permissions: string[];
  /** Colegas supervisionadas (team_supervision) — entram em "Minha carteira". */
  supervised_member_ids: string[];
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  /** Acesso proprietário à Central de Gestão completa. */
  isSuperAdmin: boolean;
  /** True quando admin com acesso global (scope='all'). False para admins restritos a uma lista. */
  isAdminAll: boolean;
  /** Pode ver o Ponto da Equipe (super admin ou permissão ponto_view). */
  canViewTeamTime: boolean;
  /** Pode alterar Ponto, Benefícios e folha (super admin ou permissão ponto_manage). */
  canManageTeamTime: boolean;
  /** Gestão delegada da equipe, sem privilégios de proprietária. */
  canManageCollaborators: boolean;
  /** Vê os acessos dos clientes (super admin ou permissão client_logins_view). */
  canViewClientLogins: boolean;
  /** Conjunto de school_ids que o usuário pode acessar (principal + extras). Para admin scope='all' = todas. */
  accessibleSchoolIds: string[];
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function loadProfile(userId: string): Promise<UserProfile | null> {
  const [profileRes, { data: roles }, { data: extras }, { data: perms }, { data: sup }] = await Promise.all([
    supabase.from('profiles').select('user_id, email, school_id, admin_scope').eq('user_id', userId).maybeSingle(),
    supabase.from('user_roles').select('role').eq('user_id', userId),
    supabase.from('user_schools').select('school_id').eq('user_id', userId),
    (supabase as any).from('user_permissions').select('permission').eq('user_id', userId),
    (supabase as any).from('team_supervision').select('member_id').eq('supervisor_id', userId),
  ]);
  const profile = profileRes.data;
  // Supervisora: soma as carteiras das colegas supervisionadas.
  const memberIds = ((sup ?? []) as any[]).map(r => r.member_id);
  const { data: supSchools } = memberIds.length
    ? await supabase.from('user_schools').select('school_id').in('user_id', memberIds)
    : { data: [] as any[] };
  if (profileRes.error) throw profileRes.error;
  if (!profile) return null;
  const role: UserRole = roles?.some(r => r.role === 'super_admin')
    ? 'super_admin'
    : roles?.some(r => r.role === 'admin') ? 'admin' : 'cliente';
  const extra_school_ids = Array.from(new Set([...(extras ?? []), ...(supSchools ?? [])].map((r: any) => r.school_id).filter(Boolean)));
  const admin_scope: AdminScope = ((profile as any).admin_scope === 'list' ? 'list' : 'all');
  const permissions = ((perms ?? []) as any[]).map(r => r.permission as string);
  return { ...profile, role, admin_scope, extra_school_ids, permissions, supervised_member_ids: memberIds };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const queryClient = useQueryClient();
  // Usuário atual: impede que o perfil de uma sessão anterior sobrescreva o da nova.
  const currentUserId = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    // Carrega o perfil; em falha de conexão tenta de novo e mantém o perfil atual.
    const fetchProfile = async (userId: string, attempt = 0): Promise<void> => {
      try {
        const p = await loadProfile(userId);
        if (!cancelled && currentUserId.current === userId) setProfile(p);
      } catch {
        if (cancelled || currentUserId.current !== userId) return;
        if (attempt < 5) {
          await new Promise(r => setTimeout(r, Math.min(2000 * 2 ** attempt, 20000)));
          return fetchProfile(userId, attempt + 1);
        }
      }
    };

    const applySession = (newSession: Session | null) => {
      const newId = newSession?.user?.id ?? null;
      const changed = newId !== currentUserId.current;
      currentUserId.current = newId;
      setSession(newSession);
      setUser(newSession?.user ?? null);
      if (changed) {
        // Troca de usuário: descarta perfil e dados em cache da pessoa anterior.
        setProfile(null);
        queryClient.clear();
      }
      return { newId, changed };
    };

    // 1. Listener PRIMEIRO (síncrono para evitar deadlock)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
      const { newId, changed } = applySession(newSession);
      if (newId && changed) setTimeout(() => { void fetchProfile(newId); }, 0);
    });

    // 2. Recupera sessão existente
    supabase.auth.getSession().then(({ data: { session: existing } }) => {
      if (cancelled) return;
      const { newId } = applySession(existing);
      if (newId) fetchProfile(newId).finally(() => { if (!cancelled) setLoading(false); });
      else setLoading(false);
    });

    return () => { cancelled = true; subscription.unsubscribe(); };
  }, [queryClient]);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  };

  const signOut = async () => {
    // Sai localmente mesmo se o servidor estiver lento, e limpa os dados da tela.
    try { await supabase.auth.signOut({ scope: 'local' }); } catch { /* sessão local já removida */ }
    currentUserId.current = null;
    setProfile(null);
    setSession(null);
    setUser(null);
    queryClient.clear();
  };

  const refreshProfile = async () => {
    if (user) {
      try {
        const p = await loadProfile(user.id);
        if (currentUserId.current === user.id) setProfile(p);
      } catch { /* conexão instável: mantém o perfil atual */ }
    }
  };

  // Relê o acesso ao voltar para a aba (mín. 2 min) e a cada 5 min — mudanças de acesso valem sem novo login.
  const lastProfileRefresh = useRef(0);
  useEffect(() => {
    const uid = user?.id;
    if (!uid) return;
    lastProfileRefresh.current = Date.now();
    const reload = (force = false) => {
      if (!force && Date.now() - lastProfileRefresh.current < 120_000) return;
      lastProfileRefresh.current = Date.now();
      loadProfile(uid)
        .then(p => { if (currentUserId.current === uid) setProfile(p); })
        .catch(() => { /* conexão instável: mantém o perfil atual */ });
    };
    const onVisible = () => { if (document.visibilityState === 'visible') reload(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    const timer = window.setInterval(() => reload(true), 300_000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      window.clearInterval(timer);
    };
  }, [user?.id]);

  // Registra 1x por dia que o cliente abriu a plataforma (acompanhamento de acessos).
  useEffect(() => {
    if (profile?.role === 'cliente') void (supabase as any).rpc('touch_client_access').then(() => {});
  }, [profile?.user_id, profile?.role]);

  const accessibleSchoolIds = useMemo<string[]>(() => {
    if (!profile) return [];
    const ids = new Set<string>();
    if (profile.school_id) ids.add(profile.school_id);
    profile.extra_school_ids.forEach(id => ids.add(id));
    return Array.from(ids);
  }, [profile]);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        isAdmin: profile?.role === 'admin' || profile?.role === 'super_admin',
        isSuperAdmin: profile?.role === 'super_admin',
        isAdminAll: (profile?.role === 'admin' || profile?.role === 'super_admin') && profile?.admin_scope !== 'list',
        canViewTeamTime: profile?.role === 'super_admin' || !!profile?.permissions?.includes('ponto_view'),
        canManageTeamTime: profile?.role === 'super_admin' || !!profile?.permissions?.includes('ponto_manage'),
        canManageCollaborators: profile?.role === 'super_admin' || (profile?.role === 'admin' && !!profile.permissions.includes('collaborators_manage')),
        canViewClientLogins: profile?.role === 'super_admin' || (profile?.role === 'admin' && !!profile.permissions.includes('client_logins_view')),
        accessibleSchoolIds,
        loading,
        signIn,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>');
  return ctx;
}
