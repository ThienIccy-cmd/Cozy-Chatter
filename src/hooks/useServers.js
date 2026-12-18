import { useCallback, useState } from "react";
import { currentChannel, servers as baseServers } from "../data/mock";
import { SERVER_TEMPLATES } from "../data/servers";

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

const buildChannels = (templateId) =>
  (SERVER_TEMPLATES.find((template) => template.id === templateId) ?? SERVER_TEMPLATES[0]).channels.map(
    (channel) => ({
      id: newId("ch"),
      name: channel.name,
      kind: channel.kind,
      private: false,
      topic: channel.topic,
      participants: channel.kind === "voice" ? [] : undefined,
    }),
  );

// Servers and their channels. Swap the setters for API calls once a backend exists.
export function useServers() {
  const [servers, setServers] = useState(baseServers);
  const [channels, setChannels] = useState(seedChannels);

  const addServer = useCallback((name, templateId, iconUrl = null) => {
    const server = {
      id: newId("srv"),
      name,
      icon: null,
      label: name.trim()[0].toUpperCase(),
      iconUrl,
      unread: false,
      mentions: 0,
    };
    const list = buildChannels(templateId);
    setServers((all) => [...all, server]);
    setChannels((all) => ({ ...all, [server.id]: list }));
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

  return { servers, channels, addServer, leaveServer, createChannel };
}
