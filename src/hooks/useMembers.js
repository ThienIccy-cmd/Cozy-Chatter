import { useCallback, useEffect, useState } from "react";
import { requireSupabase } from "../lib/supabase";

export function useMembers(serverId) {
  const [members, setMembers] = useState([]);
  const [bannedIds, setBannedIds] = useState([]);

  const load = useCallback(async () => {
    if (!serverId) return;
    const supabase = requireSupabase();
    const [{ data, error }, { data: bans, error: bansError }] = await Promise.all([
      supabase
        .from("server_members")
        .select("user_id, role_id, profiles(*), roles(name)")
        .eq("server_id", serverId),
      supabase.from("server_bans").select("user_id").eq("server_id", serverId),
    ]);
    if (error || bansError) throw error ?? bansError;
    setMembers(
      data.map((item) => ({
        id: item.profiles.id,
        name: item.profiles.name,
        initial: item.profiles.initial,
        presence: item.profiles.presence,
        role: item.roles?.name?.toLowerCase() ?? "member",
        avatarUrl: item.profiles.avatar_url,
      })),
    );
    setBannedIds(bans.map((ban) => ban.user_id).filter(Boolean));
  }, [serverId]);

  useEffect(() => {
    load().catch(console.error);
  }, [load]);

  const changeRole = useCallback(async (id, role) => {
    const supabase = requireSupabase();
    const { data: roleRow, error: roleError } = await supabase
      .from("roles")
      .select("id")
      .eq("server_id", serverId)
      .ilike("name", role)
      .single();
    if (roleError) throw roleError;
    const { error } = await supabase
      .from("server_members")
      .update({ role_id: roleRow.id })
      .eq("server_id", serverId)
      .eq("user_id", id);
    if (error) throw error;
    await load();
  }, [load, serverId]);

  const kick = useCallback(async (id) => {
    const supabase = requireSupabase();
    const { error } = await supabase
      .from("server_members")
      .delete()
      .eq("server_id", serverId)
      .eq("user_id", id);
    if (error) throw error;
    await load();
  }, [load, serverId]);

  const ban = useCallback(async (id) => {
    const supabase = requireSupabase();
    const member = members.find((item) => item.id === id);
    const [{ error: banError }, { error: kickError }] = await Promise.all([
      supabase.from("server_bans").insert({
        server_id: serverId,
        user_id: id,
        name: member?.name ?? id,
        reason: "Bị ban từ danh sách thành viên",
      }),
      supabase.from("server_members").delete().eq("server_id", serverId).eq("user_id", id),
    ]);
    if (banError || kickError) throw banError ?? kickError;
    await load();
  }, [load, members, serverId]);

  return { members, bannedIds, changeRole, kick, ban };
}
