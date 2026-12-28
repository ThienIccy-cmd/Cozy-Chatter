import { useCallback, useEffect, useState } from "react";
import { requireSupabase } from "../lib/supabase";
import { useProfileSync } from "./useProfileSync";

export function useMembers(serverId) {
  const [members, setMembers] = useState([]);
  const [bannedIds, setBannedIds] = useState([]);
  const [serverRoles, setServerRoles] = useState([]);

  const load = useCallback(async () => {
    if (!serverId) return;
    const supabase = requireSupabase();
    const [{ data, error }, { data: bans, error: bansError }, { data: roles, error: rolesError }, { data: assignments, error: assignmentsError }] =
      await Promise.all([
      supabase
        .from("server_members")
        .select("user_id, role_id, nickname, timed_out_until, joined_at, profiles(*), roles(name)")
        .eq("server_id", serverId),
      supabase.from("server_bans").select("user_id").eq("server_id", serverId),
      supabase.from("roles").select("id,name,color,permissions").eq("server_id", serverId),
      supabase
        .from("server_member_roles")
        .select("user_id,role_id,roles(name,color)")
        .eq("server_id", serverId),
    ]);
    if (error || bansError || rolesError || assignmentsError) {
      throw error ?? bansError ?? rolesError ?? assignmentsError;
    }
    const roleMap = Object.fromEntries(roles.map((role) => [role.id, role]));
    setServerRoles(roles);
    setMembers(
      data.map((item) => {
        const assigned = assignments
          .filter((assignment) => assignment.user_id === item.user_id)
          .map((assignment) => ({
            id: assignment.role_id,
            name: assignment.roles?.name ?? roleMap[assignment.role_id]?.name ?? "",
            color: assignment.roles?.color ?? roleMap[assignment.role_id]?.color ?? null,
          }));
        const primary = item.role_id ? roleMap[item.role_id] : null;
        const memberRoles = assigned.length
          ? assigned
          : primary
            ? [{ id: primary.id, name: primary.name, color: primary.color }]
            : [];
        return {
          id: item.profiles.id,
          name: item.profiles.name,
          nickname: item.nickname,
          initial: item.profiles.initial,
          presence: item.profiles.presence,
          status: item.profiles.status,
          customStatusEmoji: item.profiles.custom_status_emoji,
          customStatusText: item.profiles.custom_status_text,
          role: item.roles?.name?.toLowerCase() ?? "member",
          roles: memberRoles,
          roleId: item.role_id,
          timedOutUntil: item.timed_out_until,
          avatarUrl: item.profiles.avatar_url,
          bannerUrl: item.profiles.banner_url,
          bio: item.profiles.bio,
          accountCreatedAt: item.profiles.created_at,
          joinedAt: item.joined_at,
        };
      }),
    );
    setBannedIds(bans.map((ban) => ban.user_id).filter(Boolean));
  }, [serverId]);

  useProfileSync(load);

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

  const toggleRole = useCallback(async (id, roleId) => {
    const member = members.find((item) => item.id === id);
    if (!member) return;
    const enabled = member.roles.some((role) => role.id === roleId);
    const supabase = requireSupabase();

    if (enabled) {
      const remaining = member.roles.filter((role) => role.id !== roleId);
      const { error } = await supabase
        .from("server_member_roles")
        .delete()
        .eq("server_id", serverId)
        .eq("user_id", id)
        .eq("role_id", roleId);
      if (error) throw error;
      if (member.roleId === roleId) {
        const { error: updateError } = await supabase
          .from("server_members")
          .update({ role_id: remaining[0]?.id ?? null })
          .eq("server_id", serverId)
          .eq("user_id", id);
        if (updateError) throw updateError;
      }
    } else {
      const { error } = await supabase
        .from("server_member_roles")
        .upsert({ server_id: serverId, user_id: id, role_id: roleId });
      if (error) throw error;
      if (!member.roleId) {
        const { error: updateError } = await supabase
          .from("server_members")
          .update({ role_id: roleId })
          .eq("server_id", serverId)
          .eq("user_id", id);
        if (updateError) throw updateError;
      }
    }
    await load();
  }, [load, members, serverId]);

  const setNickname = useCallback(async (id, nickname) => {
    const supabase = requireSupabase();
    const { error } = await supabase
      .from("server_members")
      .update({ nickname: nickname.trim() || null })
      .eq("server_id", serverId)
      .eq("user_id", id);
    if (error) throw error;
    await load();
  }, [load, serverId]);

  const setTimeout = useCallback(async (id, minutes) => {
    const supabase = requireSupabase();
    const timedOutUntil = minutes > 0
      ? new Date(Date.now() + minutes * 60 * 1000).toISOString()
      : null;
    const { error } = await supabase
      .from("server_members")
      .update({ timed_out_until: timedOutUntil })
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

  return {
    members,
    serverRoles,
    bannedIds,
    changeRole,
    toggleRole,
    setNickname,
    setTimeout,
    kick,
    ban,
  };
}
