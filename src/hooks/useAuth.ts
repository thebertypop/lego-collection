import { useCallback, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { UserProfile } from '../types/database';

const USERNAME_COOLDOWN_DAYS = 30;
const USERNAME_REGEX = /^[A-Za-z0-9._-]{3,24}$/;

export function getUsernameCooldownInfo(profile: UserProfile | null) {
  if (!profile) {
    return { canChange: true, nextAllowedDate: null as Date | null, daysRemaining: 0 };
  }
  const baseDate = new Date(profile.username_changed_at || profile.created_at);
  const nextAllowedDate = new Date(
    baseDate.getTime() + USERNAME_COOLDOWN_DAYS * 24 * 60 * 60 * 1000
  );
  const diffMs = nextAllowedDate.getTime() - Date.now();
  const canChange = diffMs <= 0;
  const daysRemaining = canChange ? 0 : Math.ceil(diffMs / (24 * 60 * 60 * 1000));
  return { canChange, nextAllowedDate, daysRemaining };
}

export interface UpdateProfilePayload {
  username: string;
  avatarUrl: string | null;
  avatarBgColor: string;
}

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

  const ensureAndLoadProfile = useCallback(async (currentUser: User) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', currentUser.id)
      .maybeSingle();

    if (!error && data) {
      setProfile(data as UserProfile);
      return;
    }

    const metaUsername =
      typeof currentUser.user_metadata?.username === 'string'
        ? currentUser.user_metadata.username.trim()
        : '';
    const fallbackBase =
      metaUsername ||
      currentUser.email?.split('@')[0] ||
      `brick_${currentUser.id.slice(0, 6)}`;
    const fallbackUsername =
      fallbackBase.replace(/[^A-Za-z0-9._-]/g, '').slice(0, 20) ||
      `brick_${currentUser.id.slice(0, 6)}`;

    const { data: upserted } = await supabase
      .from('profiles')
      .upsert(
        {
          id: currentUser.id,
          username:
            fallbackUsername.length >= 3
              ? fallbackUsername
              : `brick_${currentUser.id.slice(0, 6)}`,
          avatar_bg_color: '#FE5000',
          username_changed_at: currentUser.created_at || new Date().toISOString(),
        },
        { onConflict: 'id', ignoreDuplicates: true }
      )
      .select('*')
      .maybeSingle();

    if (upserted) {
      setProfile(upserted as UserProfile);
      return;
    }

    const { data: reloaded } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', currentUser.id)
      .maybeSingle();

    setProfile((reloaded as UserProfile) || null);
  }, []);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const currentSession = data.session ?? null;
      setSession(currentSession);
      setUser(currentSession?.user ?? null);
      if (currentSession?.user) {
        void ensureAndLoadProfile(currentSession.user);
      }
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      }
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        void ensureAndLoadProfile(nextSession.user);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [ensureAndLoadProfile]);

  const signInWithIdentifier = useCallback(
    async (identifier: string, password: string) => {
      const cleaned = identifier.trim();
      if (!cleaned) {
        return { error: new Error('Veuillez saisir votre pseudo ou votre adresse e-mail.') };
      }

      let emailToUse = cleaned;
      if (!cleaned.includes('@')) {
        const { data: resolvedEmail, error: rpcError } = await supabase.rpc(
          'resolve_login_email',
          { login_identifier: cleaned }
        );
        if (rpcError || !resolvedEmail) {
          return {
            error: new Error('Aucun compte trouvé avec ce pseudo.'),
          };
        }
        emailToUse = resolvedEmail;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: emailToUse,
        password,
      });
      return { error };
    },
    []
  );

  const signUpWithUsername = useCallback(
    async (username: string, email: string, password: string) => {
      const cleanUsername = username.trim();
      if (!USERNAME_REGEX.test(cleanUsername)) {
        return {
          error: new Error(
            'Le pseudo doit contenir entre 3 et 24 caractères (lettres, chiffres, point, tiret ou underscore).'
          ),
        };
      }

      const { data: existing } = await supabase
        .from('profiles')
        .select('id')
        .ilike('username', cleanUsername)
        .maybeSingle();

      if (existing) {
        return { error: new Error('Ce pseudo est déjà utilisé.') };
      }

      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            username: cleanUsername,
          },
        },
      });

      return { error };
    },
    []
  );

  const updateProfile = useCallback(
    async ({ username, avatarUrl, avatarBgColor }: UpdateProfilePayload) => {
      if (!user) {
        return { error: new Error('Utilisateur non connecté.') };
      }

      const cleanUsername = username.trim();
      if (!USERNAME_REGEX.test(cleanUsername)) {
        return {
          error: new Error(
            'Le pseudo doit contenir entre 3 et 24 caractères (lettres, chiffres, point, tiret ou underscore).'
          ),
        };
      }

      const isUsernameChanging =
        !profile || profile.username.toLowerCase() !== cleanUsername.toLowerCase();

      if (isUsernameChanging) {
        const { canChange, nextAllowedDate } = getUsernameCooldownInfo(profile);
        if (!canChange && nextAllowedDate) {
          return {
            error: new Error(
              `Vous pourrez modifier votre pseudo à partir du ${nextAllowedDate.toLocaleDateString(
                'fr-FR'
              )}.`
            ),
          };
        }

        const { data: conflict } = await supabase
          .from('profiles')
          .select('id')
          .ilike('username', cleanUsername)
          .neq('id', user.id)
          .maybeSingle();

        if (conflict) {
          return { error: new Error('Ce pseudo est déjà pris.') };
        }
      }

      const cleanAvatarUrl = avatarUrl?.trim() || null;
      const cleanBgColor = avatarBgColor || '#FE5000';

      const { data: updated, error } = await supabase
        .from('profiles')
        .update({
          username: cleanUsername,
          avatar_url: cleanAvatarUrl,
          avatar_bg_color: cleanBgColor,
        })
        .eq('id', user.id)
        .select('*')
        .single();

      if (error) {
        return { error };
      }

      if (updated) {
        setProfile(updated as UserProfile);
      }

      if (isUsernameChanging) {
        await supabase.auth.updateUser({
          data: { username: cleanUsername },
        });
      }

      return { error: null };
    },
    [user, profile]
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
  }, []);

  return {
    session,
    user,
    profile,
    loading,
    isPasswordRecovery,
    clearPasswordRecovery,
    signInWithIdentifier,
    signUpWithUsername,
    updateProfile,
    refreshProfile: () => (user ? ensureAndLoadProfile(user) : Promise.resolve()),
    signOut,
  };
}