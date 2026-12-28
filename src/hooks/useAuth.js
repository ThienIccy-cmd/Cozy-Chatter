import { useCallback, useEffect, useState } from "react";
import { getCurrent, onOpenUrl } from "@tauri-apps/plugin-deep-link";
import { setSessionUser } from "../data/session";
import { requireSupabase } from "../lib/supabase";
import { announceProfileChange } from "./useProfileSync";

const AUTH_CALLBACK = "discord-lite://auth-callback";
const inTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const mapProfile = (row) => ({
  id: row.id,
  email: row.email,
  name: row.name,
  initial: row.initial,
  avatarUrl: row.avatar_url ?? null,
  bannerUrl: row.banner_url ?? null,
  bio: row.bio ?? "",
  status: row.status,
  presence: row.presence,
  customStatusEmoji: row.custom_status_emoji ?? "",
  customStatusText: row.custom_status_text ?? "",
  role: row.role,
});

async function loadProfile(supabase, id) {
  const { data, error } = await supabase.from("profiles").select("*").eq("id", id).single();
  if (error) throw error;
  return mapProfile(data);
}

export function useAuth() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [verificationSucceeded, setVerificationSucceeded] = useState(false);
  const [verificationError, setVerificationError] = useState(null);
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    let active = true;
    const supabase = requireSupabase();

    const applySession = async (session) => {
      if (!active) return;
      if (!session?.user) {
        setUser(null);
        setLoading(false);
        return;
      }
      try {
        const profile = await loadProfile(supabase, session.user.id);
        if (!active) return;
        setSessionUser(profile);
        setUser(profile);
      } catch (error) {
        console.error(error);
        setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    };

    supabase.auth.getSession().then(({ data }) => applySession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      applySession(session);
    });

    let stopListening = () => {};
    if (inTauri) {
      const handleDeepLink = async (urls) => {
        const url = urls.find((item) => item.startsWith(AUTH_CALLBACK));
        if (!url) return;

        try {
          const callback = new URL(url);
          const params = new URLSearchParams(callback.hash.slice(1) || callback.search.slice(1));
          const error = params.get("error_description") ?? params.get("error");
          if (error) throw new Error(error);

          // Set before signing in, so the workspace does not flash up first
          const recovery = params.get("type") === "recovery";
          if (recovery) setRecovering(true);

          const code = params.get("code");
          if (code) {
            const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
            if (exchangeError) throw exchangeError;
          } else {
            const accessToken = params.get("access_token");
            const refreshToken = params.get("refresh_token");
            if (!accessToken || !refreshToken) throw new Error("Liên kết xác minh không hợp lệ.");
            const { error: sessionError } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (sessionError) throw sessionError;
          }
          if (active) {
            setVerificationError(null);
            setVerificationSucceeded(!recovery);
          }
        } catch (error) {
          console.error(error);
          if (active) {
            setRecovering(false);
            setVerificationError(error.message);
          }
        }
      };

      getCurrent()
        .then((urls) => urls && handleDeepLink(urls))
        .catch(console.error);
      onOpenUrl(handleDeepLink)
        .then((unlisten) => {
          stopListening = unlisten;
        })
        .catch(console.error);
    }

    return () => {
      active = false;
      stopListening();
      listener.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async ({ mode, email, password, name }) => {
    const supabase = requireSupabase();
    if (mode === "register") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { name },
          emailRedirectTo: AUTH_CALLBACK,
        },
      });
      if (error) throw error;
      return { verificationRequired: !data.session };
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return { verificationRequired: false };
  }, []);

  const updateProfile = useCallback(async (patch) => {
    const supabase = requireSupabase();
    const { data, error } = await supabase
      .from("profiles")
      .update({
        name: patch.name,
        bio: patch.bio,
        avatar_url: patch.avatarUrl,
        banner_url: patch.bannerUrl,
        presence: patch.presence,
        custom_status_emoji: patch.customStatusEmoji,
        custom_status_text: patch.customStatusText,
      })
      .eq("id", user.id)
      .select("*")
      .single();
    if (error) throw error;
    const profile = mapProfile(data);
    setSessionUser(profile);
    setUser(profile);
    announceProfileChange();
  }, [user]);

  const signOut = useCallback(async () => {
    setRecovering(false);
    const supabase = requireSupabase();
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, []);

  const updatePassword = useCallback(async (password) => {
    const { error } = await requireSupabase().auth.updateUser({ password });
    if (error) throw error;
    setRecovering(false);
  }, []);

  const resetPassword = useCallback(async (email) => {
    const supabase = requireSupabase();
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: AUTH_CALLBACK });
    if (error) throw error;
  }, []);

  return {
    user,
    loading,
    verificationSucceeded,
    verificationError,
    signIn,
    signOut,
    updateProfile,
    resetPassword,
    recovering,
    updatePassword,
  };
}
