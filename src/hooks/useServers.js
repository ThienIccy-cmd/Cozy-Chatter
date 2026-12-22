import { useCallback, useState } from "react";
import { currentChannel, servers as baseServers } from "../data/mock";
import { SERVER_DEFAULTS, SERVER_TEMPLATES } from "../data/servers";

let counter = 0;
const newId = (prefix) => `${prefix}-${Date.now().toString(36)}-${counter++}`;

// channel: { id, name, kind: "text" | "voice", private, topic?, participants? }
const seedChannels = {
  mono: [
    { id: "general", name: currentChannel.name, kind: "text", private: false, topic: currentChannel.topic },
    { id: "announcements", name: "announcements", kind: "text", private: false, topic: "Thông báo chính thức của team" },
    { id: "ideas", name: "ideas", kind: "text", private: false, topic: "Ý tưởng mới, cứ ném vào đây" },
    { id: "private-lab", name: "private-lab", kind: "text", private: true, topic: "Khu thử nghiệm của nhóm thiết kế" },
    { id: "studio-live", name: "Studio Live", kind: "voice", private: false, participants: ["minh", "thanh", "lan"] },
    { id: "quiet-room", name: "Quiet Room", kind: "voice", private: false, participants: [] },
  ],
};

// Every server starts with the three built-in roles. Names for admin and mod are coloured in chat.
const seedRoles = () => [
  { id: "admin", name: "Admin", color: "#f87171", builtin: true, permissions: { view: true, channels: true, invite: true, pin: true, moderate: true, admin: true } },
  { id: "mod", name: "Mod", color: "#60a5fa", builtin: true, permissions: { view: true, channels: true, invite: true, pin: true, moderate: true, admin: false } },
  { id: "member", name: "Member", color: null, builtin: true, permissions: { view: true, channels: false, invite: true, pin: false, moderate: false, admin: false } },
];

const seedBans = { mono: [{ id: "ban-1", name: "spambot42", reason: "Gửi liên kết quảng cáo", date: "12/12/2026" }] };

const channelObject = (channel) => ({
  id: newId("ch"),
  name: channel.name,
  kind: channel.kind,
  private: false,
  topic: channel.topic,
  participants: channel.kind === "voice" ? [] : undefined,
});

const templateChannels = (templateId) =>
  (SERVER_TEMPLATES.find((template) => template.id === templateId) ?? SERVER_TEMPLATES[0]).channels;

// Servers and their channels. Swap the setters for API calls once a backend exists.
export function useServers() {
  const [servers, setServers] = useState(baseServers);
  const [channels, setChannels] = useState(seedChannels);
  const [roles, setRoles] = useState({ mono: seedRoles() });
  const [bans, setBans] = useState(seedBans);

  // config: { name, iconUrl, accent, description, templateId, channels?, privacy, requireVerified,
  //           defaultNotifications }. `channels` overrides the template's list (the wizard edits it).
  const addServer = useCallback((config) => {
    const { name, iconUrl = null, templateId = "community", channels: custom } = config;
    const server = {
      id: newId("srv"),
      name,
      icon: null,
      label: name.trim()[0].toUpperCase(),
      iconUrl,
      accent: config.accent ?? SERVER_DEFAULTS.accent,
      description: config.description ?? SERVER_DEFAULTS.description,
      privacy: config.privacy ?? SERVER_DEFAULTS.privacy,
      requireVerified: config.requireVerified ?? SERVER_DEFAULTS.requireVerified,
      defaultNotifications: config.defaultNotifications ?? SERVER_DEFAULTS.defaultNotifications,
      unread: false,
      mentions: 0,
    };
    const list = (custom ?? templateChannels(templateId)).map(channelObject);
    setServers((all) => [...all, server]);
    setChannels((all) => ({ ...all, [server.id]: list }));
    setRoles((all) => ({ ...all, [server.id]: seedRoles() }));
    return { server, firstChannel: list.find((channel) => channel.kind === "text") };
  }, []);

  const leaveServer = useCallback((serverId) => {
    setServers((all) => all.filter((server) => server.id !== serverId));
    setChannels((all) => {
      const { [serverId]: _removed, ...rest } = all;
      return rest;
    });
  }, []);

  const createChannel = useCallback((serverId, { name, kind, isPrivate }) => {
    const channel = {
      id: newId("ch"),
      name,
      kind,
      private: isPrivate,
      topic: kind === "text" ? "Kênh mới, chưa có chủ đề" : undefined,
      participants: kind === "voice" ? [] : undefined,
    };
    setChannels((all) => ({ ...all, [serverId]: [...(all[serverId] ?? []), channel] }));
    return channel;
  }, []);

  const updateServer = useCallback((serverId, patch) => {
    setServers((all) =>
      all.map((server) =>
        server.id === serverId
          ? { ...server, ...patch, label: patch.name ? patch.name.trim()[0]?.toUpperCase() ?? server.label : server.label }
          : server,
      ),
    );
  }, []);

  const updateChannel = useCallback((serverId, channelId, patch) => {
    setChannels((all) => ({
      ...all,
      [serverId]: (all[serverId] ?? []).map((channel) => (channel.id === channelId ? { ...channel, ...patch } : channel)),
    }));
  }, []);

  const deleteChannel = useCallback((serverId, channelId) => {
    setChannels((all) => ({ ...all, [serverId]: (all[serverId] ?? []).filter((channel) => channel.id !== channelId) }));
  }, []);

  const saveRoles = useCallback((serverId, list) => setRoles((all) => ({ ...all, [serverId]: list })), []);

  const unban = useCallback((serverId, banId) => {
    setBans((all) => ({ ...all, [serverId]: (all[serverId] ?? []).filter((ban) => ban.id !== banId) }));
  }, []);

  return { servers, channels, roles, bans, addServer, leaveServer, createChannel, updateServer, updateChannel, deleteChannel, saveRoles, unban };
}
