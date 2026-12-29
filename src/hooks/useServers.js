import { useCallback, useEffect, useState } from "react";
import { currentUser, setSessionMembers } from "../data/session";
import { SERVER_TEMPLATES } from "../data/servers";
import { requireSupabase } from "../lib/supabase";
import { announceProfileChange, useProfileSync } from "./useProfileSync";

const HOME_SERVER = { id: "home", name: "Tin nhắn trực tiếp", icon: "dm", unread: false, mentions: 0 };

const mapServer = (row) => ({
  id: row.id,
  ownerId: row.owner_id,
  name: row.name,
  icon: row.icon,
  label: row.label,
  iconUrl: row.icon_url,
  accent: row.accent,
  description: row.description,
  privacy: row.privacy,
  requireVerified: row.require_verified,
  defaultNotifications: row.default_notifications,
  unread: false,
  mentions: 0,
});

const mapChannel = (row) => ({
  id: row.id,
  name: row.name,
  kind: row.kind,
  private: row.is_private,
  nsfw: Boolean(row.is_nsfw),
  icon: row.icon ?? "",
  color: row.color ?? "",
  topic: row.topic,
  participants: row.kind === "voice" ? [] : undefined,
});

const mapRole = (row) => ({
  id: row.id,
  name: row.name,
  color: row.color,
  builtin: row.builtin,
  permissions: row.permissions,
});

const mapBan = (row) => ({
  id: row.id,
  name: row.name,
  reason: row.reason,
  date: new Date(row.banned_at).toLocaleDateString("vi-VN"),
});

const templateChannels = (templateId) =>
  (SERVER_TEMPLATES.find((template) => template.id === templateId) ?? SERVER_TEMPLATES[0]).channels;

export function useServers() {
  const [servers, setServers] = useState([HOME_SERVER]);
  const [channels, setChannels] = useState({});
  const [roles, setRoles] = useState({});
  const [bans, setBans] = useState({});

  const load = useCallback(async () => {
    const supabase = requireSupabase();
    const { data: memberships, error: membershipsError } = await supabase
      .from("server_members")
      .select("server_id, role_id, folder_id, position, servers(*)")
      .eq("user_id", currentUser.id);
    if (membershipsError) throw membershipsError;

    const serverIds = memberships.map((item) => item.server_id);
    const [{ data: folders, error: foldersError }, { data: channelRows, error: channelsError }, { data: roleRows, error: rolesError }, { data: banRows, error: bansError }] =
      await Promise.all([
        supabase.from("server_folders").select("*").eq("user_id", currentUser.id),
        serverIds.length ? supabase.from("channels").select("*").in("server_id", serverIds).order("position") : Promise.resolve({ data: [], error: null }),
        serverIds.length ? supabase.from("roles").select("*").in("server_id", serverIds) : Promise.resolve({ data: [], error: null }),
        serverIds.length ? supabase.from("server_bans").select("*").in("server_id", serverIds) : Promise.resolve({ data: [], error: null }),
      ]);
    if (foldersError || channelsError || rolesError || bansError) {
      throw foldersError ?? channelsError ?? rolesError ?? bansError;
    }

    const dbServers = memberships.map((item) => ({
      ...mapServer(item.servers),
      folderId: item.folder_id,
      position: item.position,
    }));
    const folderServers = folders.map((folder) => ({
      id: folder.id,
      name: folder.name,
      kind: "folder",
      serverIds: dbServers.filter((server) => server.folderId === folder.id).map((server) => server.id),
    }));

    setServers([HOME_SERVER, ...folderServers, ...dbServers]);
    setChannels(
      Object.fromEntries(
        serverIds.map((serverId) => [
          serverId,
          channelRows.filter((channel) => channel.server_id === serverId).map(mapChannel),
        ]),
      ),
    );
    setRoles(
      Object.fromEntries(
        serverIds.map((serverId) => [
          serverId,
          roleRows.filter((role) => role.server_id === serverId).map(mapRole),
        ]),
      ),
    );
    const { data: accessRows } = await supabase.from("channel_roles").select("channel_id, role_id");
    setChannels((all) => Object.fromEntries(Object.entries(all).map(([serverId, list]) => [
      serverId,
      list.map((channel) => ({
        ...channel,
        allowedRoles: (accessRows ?? []).filter((row) => row.channel_id === channel.id).map((row) => row.role_id),
      })),
    ])));
    setBans(
      Object.fromEntries(
        serverIds.map((serverId) => [
          serverId,
          banRows.filter((ban) => ban.server_id === serverId).map(mapBan),
        ]),
      ),
    );

    if (serverIds.length) {
      const { data: memberRows, error: memberError } = await supabase
        .from("server_members")
        .select("server_id, user_id, role_id, profiles(*)")
        .in("server_id", serverIds);
      if (memberError) throw memberError;
      setSessionMembers(
        memberRows.map((item) => ({
          id: item.profiles.id,
          serverId: item.server_id,
          name: item.profiles.name,
          initial: item.profiles.initial,
          presence: item.profiles.presence,
          role: item.profiles.role,
          avatarUrl: item.profiles.avatar_url,
          bannerUrl: item.profiles.banner_url,
        })),
      );
    } else {
      setSessionMembers([]);
    }
  }, []);

  useProfileSync(load);

  useEffect(() => {
    load().catch(console.error);
    const supabase = requireSupabase();
    const channel = supabase
      .channel("server-data")
      .on("postgres_changes", { event: "*", schema: "public", table: "servers" }, () => load().catch(console.error))
      .on("postgres_changes", { event: "*", schema: "public", table: "server_members" }, () => load().catch(console.error))
      .on("postgres_changes", { event: "*", schema: "public", table: "channels" }, () => load().catch(console.error))
      .on("postgres_changes", { event: "*", schema: "public", table: "roles" }, () => load().catch(console.error))
      .on("postgres_changes", { event: "*", schema: "public", table: "channel_roles" }, () => load().catch(console.error))
      .on("postgres_changes", { event: "*", schema: "public", table: "server_bans" }, () => load().catch(console.error))
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, [load]);

  const addServer = useCallback(async (config) => {
    const supabase = requireSupabase();
    const custom = config.channels ?? templateChannels(config.templateId ?? "community");
    const { data, error } = await supabase.rpc("create_server", {
      config: {
        name: config.name,
        icon_url: config.iconUrl ?? null,
        accent: config.accent,
        description: config.description,
        privacy: config.privacy,
        require_verified: config.requireVerified,
        default_notifications: config.defaultNotifications,
        channels: custom.map((channel) => ({
          name: channel.name,
          kind: channel.kind,
          is_private: channel.isPrivate ?? false,
          topic: channel.topic,
        })),
      },
    });
    if (error) throw error;
    const server = mapServer(data.server);
    const list = data.channels.map(mapChannel);
    setServers((all) => [...all, server]);
    setChannels((all) => ({ ...all, [server.id]: list }));
    setRoles((all) => ({ ...all, [server.id]: data.roles.map(mapRole) }));
    return { server, firstChannel: list.find((channel) => channel.kind === "text") };
  }, []);

  const leaveServer = useCallback(async (serverId) => {
    const supabase = requireSupabase();
    const server = servers.find((item) => item.id === serverId);
    const query = server?.ownerId === currentUser.id
      ? supabase.from("servers").delete().eq("id", serverId)
      : supabase.from("server_members").delete().eq("server_id", serverId).eq("user_id", currentUser.id);
    const { error } = await query;
    if (error) throw error;
    await load();
  }, [load, servers]);

  const reorderServers = useCallback(async (fromId, toId, position = "before") => {
    const supabase = requireSupabase();
    const source = servers.find((server) => server.id === fromId);
    const target = servers.find((server) => server.id === toId);
    if (!source || !target || fromId === toId) return;

    if (position === "group") {
      const { data: folder, error } = await supabase
        .from("server_folders")
        .insert({ user_id: currentUser.id, name: "Nhóm server" })
        .select("*")
        .single();
      if (error) throw error;
      const { error: updateError } = await supabase
        .from("server_members")
        .update({ folder_id: folder.id })
        .in("server_id", [fromId, toId])
        .eq("user_id", currentUser.id);
      if (updateError) throw updateError;
    } else {
      const { error } = await supabase
        .from("server_members")
        .update({ position: position === "after" ? target.position + 1 : target.position })
        .eq("server_id", fromId)
        .eq("user_id", currentUser.id);
      if (error) throw error;
    }
    await load();
  }, [load, servers]);

  const createChannel = useCallback(async (serverId, data) => {
    const supabase = requireSupabase();
    const { data: row, error } = await supabase
      .from("channels")
      .insert({
        server_id: serverId,
        name: data.name,
        kind: data.kind,
        is_private: data.isPrivate,
        ...(data.isNsfw && { is_nsfw: true }),
        ...(data.icon && { icon: data.icon }),
        ...(data.color && { color: data.color }),
        topic: data.kind === "text" ? "Kênh mới, chưa có chủ đề" : null,
      })
      .select("*")
      .single();
    if (error) throw error;
    const channel = mapChannel(row);
    setChannels((all) => ({ ...all, [serverId]: [...(all[serverId] ?? []), channel] }));
    return channel;
  }, []);

  const updateServer = useCallback(async (serverId, patch) => {
    const supabase = requireSupabase();
    const dbPatch = {
      name: patch.name,
      icon_url: patch.iconUrl,
      accent: patch.accent,
      description: patch.description,
      privacy: patch.privacy,
      require_verified: patch.requireVerified,
      default_notifications: patch.defaultNotifications,
    };
    Object.keys(dbPatch).forEach((key) => dbPatch[key] === undefined && delete dbPatch[key]);
    const { error } = await supabase.from("servers").update(dbPatch).eq("id", serverId);
    if (error) throw error;
    await load();
  }, [load]);

  const updateChannel = useCallback(async (serverId, channelId, patch) => {
    const supabase = requireSupabase();
    const dbPatch = {
      name: patch.name,
      is_private: patch.private,
      is_nsfw: patch.nsfw,
      // an empty choice goes back to the default
      icon: patch.icon === "" ? null : patch.icon,
      color: patch.color === "" ? null : patch.color,
      topic: patch.topic,
    };
    Object.keys(dbPatch).forEach((key) => dbPatch[key] === undefined && delete dbPatch[key]);
    const { error } = await supabase.from("channels").update(dbPatch).eq("id", channelId);
    if (error) throw error;
    if (patch.allowedRoles) {
      const { error: clearError } = await supabase.from("channel_roles").delete().eq("channel_id", channelId);
      if (clearError) throw clearError;
      if (patch.allowedRoles.length) {
        const { error: grantError } = await supabase.from("channel_roles")
          .insert(patch.allowedRoles.map((roleId) => ({ channel_id: channelId, role_id: roleId })));
        if (grantError) throw grantError;
      }
    }
    await load();
  }, [load]);

  const deleteChannel = useCallback(async (serverId, channelId) => {
    const supabase = requireSupabase();
    const { error } = await supabase.from("channels").delete().eq("id", channelId);
    if (error) throw error;
    setChannels((all) => ({ ...all, [serverId]: (all[serverId] ?? []).filter((channel) => channel.id !== channelId) }));
  }, []);

  const saveRoles = useCallback(async (serverId, list) => {
    const supabase = requireSupabase();
    const rows = list.map((role) => ({
      id: role.id,
      server_id: serverId,
      name: role.name,
      color: role.color,
      builtin: role.builtin,
      permissions: role.permissions,
    }));
    const { error } = await supabase.from("roles").upsert(rows);
    if (error) throw error;
    const { error: removeError } = await supabase.from("roles").delete()
      .eq("server_id", serverId).eq("builtin", false)
      .not("id", "in", `(${rows.map((row) => row.id).join(",")})`);
    if (removeError) throw removeError;
    await load();
  }, [load]);

  const unban = useCallback(async (serverId, banId) => {
    const supabase = requireSupabase();
    const { error } = await supabase.from("server_bans").delete().eq("id", banId);
    if (error) throw error;
    setBans((all) => ({ ...all, [serverId]: (all[serverId] ?? []).filter((ban) => ban.id !== banId) }));
  }, []);

  const joinServer = useCallback(async (code) => {
    const { data, error } = await requireSupabase().rpc("join_with_invite", { invite: code });
    if (error) throw error;
    await load();
    announceProfileChange(); // reload member lists and names
    return data;
  }, [load]);

  return { servers, channels, roles, bans, joinServer, addServer, leaveServer, reorderServers, createChannel, updateServer, updateChannel, deleteChannel, saveRoles, unban };
}
