import { useCallback, useEffect, useState } from "react";
import { setSessionUser } from "../data/session";
import { requireSupabase } from "../lib/supabase";

const mapProfile = (row) => ({
  id: row.id,
  email: row.email,
  name: row.name,
  initial: row.initial,
  avatarUrl: row.avatar_url ?? null,
  bio: row.bio ?? "",
  status: row.status,
  presence: row.presence,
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
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => applySession(session));
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async ({ mode, email, password, name }) => {
    const supabase = requireSupabase();
    if (mode === "register") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name } },
      });
      if (error) throw error;
      if (!data.session) throw new Error("Kiểm tra email để xác nhận tài khoản.");
      return;
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }, []);

  const updateProfile = useCallback(async (patch) => {
    const supabase = requireSupabase();
    const { data, error } = await supabase
      .from("profiles")
      .update({
        name: patch.name,
        bio: patch.bio,
        avatar_url: patch.avatarUrl,
      })
      .eq("id", user.id)
      .select("*")
      .single();
    if (error) throw error;
    const profile = mapProfile(data);
    setSessionUser(profile);
    setUser(profile);
  }, [user]);

  const signOut = useCallback(async () => {
    const supabase = requireSupabase();
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, []);

  const resetPassword = useCallback(async (email) => {
    const supabase = requireSupabase();
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) throw error;
  }, []);

  return { user, loading, signIn, signOut, updateProfile, resetPassword };
}
