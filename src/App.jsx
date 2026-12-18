import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LogOut } from "lucide-react";
import { OverlayProvider, useOverlay } from "./overlays/OverlayProvider";
import ConnectionBanner from "./components/common/ConnectionBanner";
import NotificationStack from "./components/notifications/NotificationStack";
import TitleBar from "./components/layout/TitleBar";
import ServerRail from "./components/layout/ServerRail";
import ChannelSidebar from "./components/layout/ChannelSidebar";
import ChatArea from "./components/chat/ChatArea";
import MemberList from "./components/members/MemberList";
import DmSidebar from "./components/home/DmSidebar";
import DmChat from "./components/home/DmChat";
import FriendsPanel from "./components/home/FriendsPanel";
import AuthScreen from "./components/auth/AuthScreen";
import VoiceRoom from "./components/voice/VoiceRoom";
import ShareScreenModal from "./components/voice/ShareScreenModal";
import ConfirmDialog from "./components/common/ConfirmDialog";
import CreateServerModal from "./components/modals/CreateServerModal";
import CreateChannelModal from "./components/modals/CreateChannelModal";
import InviteModal from "./components/modals/InviteModal";
import QuickSwitcher from "./components/modals/QuickSwitcher";
import { currentUser } from "./data/mock";
import { useAppBadge } from "./hooks/useAppBadge";
import { useAuth } from "./hooks/useAuth";
import { useChatMessages } from "./hooks/useChatMessages";
import { useConnection } from "./hooks/useConnection";
import { useFirstLoad } from "./hooks/useFirstLoad";
import { useIncomingDemo } from "./hooks/useIncomingDemo";
import { useHome } from "./hooks/useHome";
import { useServers } from "./hooks/useServers";
import { useVoice } from "./hooks/useVoice";

const omit = (object, key) => {
  const { [key]: _removed, ...rest } = object;
  return rest;
};

function Workspace({ onSignOut }) {
  const { toast } = useOverlay();
  const [membersOpen, setMembersOpen] = useState(true);
  // null = no server selected until the player clicks one; "home" = DMs + friends
  const [activeServerId, setActiveServerId] = useState(null);
  const [activeChannels, setActiveChannels] = useState({}); // serverId -> channelId
  // null | { type: "createServer" | "createChannel" | "invite" | "leave" | "switcher", ... }
  const [modal, setModal] = useState(null);

  const home = useHome();
  const voice = useVoice();
  const [voiceOpen, setVoiceOpen] = useState(false); // show the call instead of the text chat
  const { servers, channels, addServer, leaveServer, createChannel } = useServers();

  const realServers = servers.filter((server) => server.id !== "home");
  const currentServer = realServers.find((server) => server.id === activeServerId) ?? realServers[0] ?? null;
  const inHome = activeServerId === "home" || !currentServer;

  const serverChannels = currentServer ? (channels[currentServer.id] ?? []) : [];
  const activeChannel =
    serverChannels.find((channel) => channel.id === activeChannels[currentServer?.id]) ??
    serverChannels.find((channel) => channel.kind === "text") ??
    null;
  const activeDm = home.conversations.find((conversation) => conversation.id === home.activeDmId);

  const showVoice =
    voiceOpen && voice.session && currentServer && voice.session.serverId === currentServer.id && !inHome;

  // ----- connection, messages, unread -----
  const connection = useConnection();
  const onlineRef = useRef(connection.online);
  onlineRef.current = connection.online;

  const storeKey = currentServer && activeChannel ? `${currentServer.id}/${activeChannel.id}` : "none";
  const chat = useChatMessages(storeKey, () => onlineRef.current);
  const loadingMessages = useFirstLoad(storeKey, 500);

  const [unread, setUnread] = useState({}); // storeKey -> { count, mentions }
  const [mutedChannels, setMutedChannels] = useState(() => new Set());
  const [notices, setNotices] = useState([]);

  // The channel the person is actually looking at right now
  const viewingKey = inHome || showVoice ? null : storeKey;
  const live = useRef({});
  live.current = { viewingKey, mutedChannels, channels };

  useEffect(() => {
    if (viewingKey) setUnread((all) => (all[viewingKey] ? omit(all, viewingKey) : all));
  }, [viewingKey]);

  const dismissNotice = useCallback((id) => setNotices((list) => list.filter((n) => n.id !== id)), []);

  const receiveMessage = useCallback(
    ({ serverId, channelId, authorId, text }) => {
      const channel = live.current.channels[serverId]?.find((item) => item.id === channelId);
      if (!channel) return;

      const key = `${serverId}/${channelId}`;
      chat.receive(key, {
        id: `in-${Date.now()}-${key}`,
        authorId,
        text,
        createdAt: Date.now(),
        replyToId: null,
        attachment: null,
        sticker: null,
        reactions: [],
      });

      if (live.current.viewingKey === key) return; // already on screen, nothing to flag

      const mention = text.includes(`@${currentUser.name}`);
      setUnread((all) => ({
        ...all,
        [key]: { count: (all[key]?.count ?? 0) + 1, mentions: (all[key]?.mentions ?? 0) + (mention ? 1 : 0) },
      }));

      if (!live.current.mutedChannels.has(key)) {
        setNotices((list) =>
          [{ id: `n-${Date.now()}`, storeKey: key, serverId, channelId, channelName: channel.name, authorId, text }, ...list].slice(0, 3),
        );
      }
    },
    [chat.receive], // eslint-disable-line react-hooks/exhaustive-deps
  );
  useIncomingDemo(receiveMessage);

  const openNotice = (item) => {
    goChannel(item.serverId, item.channelId);
    dismissNotice(item.id);
  };

  const replyFromNotice = (item, text) => {
    chat.sendMessage({ text }, item.storeKey); // goes through the normal "sending" flow
    setUnread((all) => omit(all, item.storeKey));
    dismissNotice(item.id);
    toast("Đã gửi trả lời");
  };

  const muteFromNotice = (item) => {
    setMutedChannels((set) => new Set(set).add(item.storeKey));
    dismissNotice(item.id);
    toast(`Đã tắt thông báo #${item.channelName}`, { tone: "info" });
  };

  // Back online after an outage
  const lastConnection = useRef(connection.state);
  useEffect(() => {
    if (lastConnection.current !== "online" && connection.state === "online") toast("Đã kết nối lại");
    lastConnection.current = connection.state;
  }, [connection.state, toast]);

  // Dev only: Ctrl+Shift+O pretends the connection dropped, to see the banner and failed sends
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    const handleKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === "o") {
        event.preventDefault();
        connection.toggleSimulated();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [connection.toggleSimulated]); // eslint-disable-line react-hooks/exhaustive-deps

  // ----- badges: rail, sidebar and the app icon -----
  const dmUnread = home.conversations.filter((conversation) => conversation.unread).length;
  const channelTotals = useMemo(() => {
    const perServer = {};
    for (const [key, value] of Object.entries(unread)) {
      const serverId = key.split("/")[0];
      const sum = (perServer[serverId] ??= { count: 0, mentions: 0 });
      sum.count += value.count;
      sum.mentions += value.mentions;
    }
    return perServer;
  }, [unread]);

  const railServers = useMemo(
    () =>
      servers.map((server) => {
        if (server.id === "home") return { ...server, unread: dmUnread > 0, mentions: dmUnread };
        const sum = channelTotals[server.id];
        return { ...server, unread: Boolean(sum?.count), mentions: sum?.mentions ?? 0 };
      }),
    [servers, channelTotals, dmUnread],
  );

  const sidebarUnread = useMemo(() => {
    const result = {};
    for (const [key, value] of Object.entries(unread)) {
      const [serverId, channelId] = key.split("/");
      if (serverId === currentServer?.id) result[channelId] = value;
    }
    return result;
  }, [unread, currentServer?.id]);

  const totalMentions = Object.values(channelTotals).reduce((n, v) => n + v.mentions, 0) + dmUnread;
  const totalUnread = Object.values(channelTotals).reduce((n, v) => n + v.count, 0) + dmUnread;
  useAppBadge({ mentions: totalMentions, unread: totalUnread });

  const closeModal = useCallback(() => setModal(null), []);
  const openSwitcher = useCallback(() => setModal({ type: "switcher" }), []);

  const goChannel = useCallback((serverId, channelId) => {
    setVoiceOpen(false);
    setActiveServerId(serverId);
    setActiveChannels((current) => ({ ...current, [serverId]: channelId }));
  }, []);

  const goDm = useCallback(
    (conversationId) => {
      setActiveServerId("home");
      home.openDm(conversationId);
    },
    [home.openDm], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const handleCreateServer = ({ name, templateId, iconUrl }) => {
    const { server, firstChannel } = addServer(name, templateId, iconUrl);
    setModal(null);
    goChannel(server.id, firstChannel.id);
    toast(`Đã tạo máy chủ “${name}”`);
  };

  const handleJoinServer = (code) => {
    const { server, firstChannel } = addServer(`Server ${code}`, "community");
    setModal(null);
    goChannel(server.id, firstChannel.id);
    toast(`Đã tham gia ${server.name}`);
  };

  const handleCreateChannel = (data) => {
    const channel = createChannel(modal.serverId, data);
    setModal(null);
    if (channel.kind === "text") goChannel(modal.serverId, channel.id);
    toast(`Đã tạo kênh ${channel.kind === "text" ? "#" : ""}${channel.name}`);
  };

  const joinVoice = (channel) => {
    if (voice.session?.channelId !== channel.id) {
      voice.join(currentServer.id, channel);
      toast(`Đã tham gia ${channel.name}`);
    }
    setVoiceOpen(true);
  };

  const leaveVoice = () => {
    voice.leave();
    setVoiceOpen(false);
    toast("Đã rời kênh thoại", { tone: "info" });
  };

  const toggleMute = () => {
    toast(voice.muted ? "Đã bật micro" : "Đã tắt micro", { tone: "info" });
    voice.toggleMute();
  };

  const toggleDeafen = () => {
    toast(voice.deafened ? "Đã bật âm thanh" : "Đã tắt âm thanh", { tone: "info" });
    voice.toggleDeafen();
  };

  const toggleShare = () => {
    if (voice.sharing) {
      voice.stopShare();
      toast("Đã dừng chia sẻ màn hình", { tone: "info" });
    } else {
      setModal({ type: "shareScreen" });
    }
  };

  const handleStartShare = (options) => {
    voice.startShare(options);
    setModal(null);
    toast("Bắt đầu phát trực tiếp");
  };

  // Ctrl+M toggles the mic from anywhere in the app
  useEffect(() => {
    const handleKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "m") {
        event.preventDefault();
        toggleMute();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  });

  const handleLeaveServer = () => {
    if (voice.session?.serverId === modal.serverId) {
      voice.leave();
      setVoiceOpen(false);
    }
    leaveServer(modal.serverId);
    setModal(null);
    setActiveServerId("home");
    toast("Đã rời khỏi máy chủ");
  };

  // Items for the Ctrl+K switcher. Same group must stay contiguous (the list prints a heading per group).
  const switcherItems = useMemo(() => {
    const items = [];

    serverChannels
      .filter((channel) => channel.kind === "text")
      .forEach((channel) =>
        items.push({
          id: `ch-${channel.id}`,
          group: "Kênh gần đây",
          kind: "channel",
          label: channel.name,
          sublabel: currentServer.name,
          private: channel.private,
          run: () => goChannel(currentServer.id, channel.id),
        }),
      );

    home.conversations.forEach((conversation) => {
      const isGroup = conversation.kind === "group";
      const user = isGroup ? null : home.people[conversation.userId];
      items.push({
        id: `dm-${conversation.id}`,
        group: "Tin nhắn trực tiếp",
        kind: isGroup ? "group" : "dm",
        label: isGroup ? conversation.name : user.name,
        user,
        run: () => goDm(conversation.id),
      });
    });

    realServers.forEach((server) =>
      items.push({
        id: `srv-${server.id}`,
        group: "Server",
        kind: "server",
        label: server.name,
        run: () => setActiveServerId(server.id),
      }),
    );

    return items;
  }, [serverChannels, currentServer, home.conversations, home.people, realServers, goChannel, goDm]);

  return (
    <div className="app">
      <TitleBar onOpenSwitcher={openSwitcher} />
      <ConnectionBanner state={connection.state} onRetry={connection.retry} />
      <div className="window">
        <div className="sidebar-dock">
          <ServerRail
            servers={railServers}
            activeId={activeServerId}
            onSelect={setActiveServerId}
            onAdd={() => setModal({ type: "createServer" })}
          />
          {inHome ? (
            <DmSidebar
              people={home.people}
              conversations={home.conversations}
              activeDmId={home.activeDmId}
              onOpenFriends={home.openFriends}
              onOpenDm={home.openDm}
              muted={voice.selfMuted}
              deafened={voice.deafened}
              onToggleMute={toggleMute}
              onToggleDeafen={toggleDeafen}
              onSettings={() => toast("Cài đặt người dùng sẽ sớm có mặt.", { tone: "info" })}
            />
          ) : (
            <ChannelSidebar
              server={currentServer}
              channels={serverChannels}
              activeChannelId={showVoice ? null : activeChannel?.id}
              unread={sidebarUnread}
              onSelectChannel={(channelId) => goChannel(currentServer.id, channelId)}
              onCreateChannel={(kind) => setModal({ type: "createChannel", serverId: currentServer.id, kind })}
              onInvite={() => setModal({ type: "invite", serverId: currentServer.id })}
              onServerSettings={() => toast("Cài đặt server sẽ sớm có mặt.", { tone: "info" })}
              onLeave={() => setModal({ type: "leave", serverId: currentServer.id })}
              voice={voice.session}
              voiceViewing={Boolean(showVoice)}
              voiceSelfId={currentUser.id}
              onJoinVoice={joinVoice}
              onLeaveVoice={leaveVoice}
              muted={voice.selfMuted}
              deafened={voice.deafened}
              onToggleMute={toggleMute}
              onToggleDeafen={toggleDeafen}
              onSettings={() => toast("Cài đặt người dùng sẽ sớm có mặt.", { tone: "info" })}
            />
          )}
        </div>

        {/* Kept mounted (just hidden) so server chat state survives a trip to DMs */}
        <div className="view" hidden={inHome || showVoice}>
          {currentServer && activeChannel && (
            <ChatArea
              storeKey={storeKey}
              chat={chat}
              loading={loadingMessages}
              channel={activeChannel}
              membersOpen={membersOpen}
              onToggleMembers={() => setMembersOpen((open) => !open)}
            />
          )}
          {membersOpen && <MemberList />}
        </div>

        {showVoice && (
          <VoiceRoom
            channelName={voice.session.channelName}
            participants={voice.participants}
            speakingId={voice.speakingId}
            muted={voice.muted}
            deafened={voice.deafened}
            cameraOn={voice.cameraOn}
            sharing={voice.sharing}
            userSettings={voice.userSettings}
            onToggleMute={toggleMute}
            onToggleDeafen={toggleDeafen}
            onToggleCamera={voice.toggleCamera}
            onShare={toggleShare}
            onLeave={leaveVoice}
            onChat={() => toast("Chat của kênh thoại sẽ sớm có mặt.", { tone: "info" })}
            onUserVolume={voice.setUserVolume}
            onUserLocalMute={voice.toggleLocalMute}
          />
        )}

        {inHome &&
          (activeDm ? (
            <DmChat
              conversation={activeDm}
              people={home.people}
              messages={home.messages[activeDm.id] ?? []}
              onSend={(text) => home.sendMessage(activeDm.id, text)}
            />
          ) : (
            <FriendsPanel
              people={home.people}
              friends={home.friends}
              pendingCount={home.pendingIncoming}
              onMessage={home.openDmWithUser}
              onAccept={home.acceptRequest}
              onRemove={home.removeRelation}
              onSendRequest={home.sendRequest}
            />
          ))}
      </div>

      <NotificationStack
        items={notices}
        onOpen={openNotice}
        onReply={replyFromNotice}
        onMute={muteFromNotice}
        onDismiss={dismissNotice}
      />

      {modal?.type === "createServer" && (
        <CreateServerModal onClose={closeModal} onCreate={handleCreateServer} onJoin={handleJoinServer} />
      )}
      {modal?.type === "createChannel" && (
        <CreateChannelModal
          defaultKind={modal.kind}
          existingNames={(channels[modal.serverId] ?? []).map((channel) => channel.name)}
          onClose={closeModal}
          onCreate={handleCreateChannel}
        />
      )}
      {modal?.type === "invite" && (
        <InviteModal server={servers.find((server) => server.id === modal.serverId)} onClose={closeModal} />
      )}
      {modal?.type === "leave" && (
        <ConfirmDialog
          icon={LogOut}
          title="Rời khỏi máy chủ?"
          message="Bạn sẽ không thể xem các kênh của máy chủ này trừ khi được mời lại."
          confirmLabel="Xác nhận rời"
          onConfirm={handleLeaveServer}
          onCancel={closeModal}
        />
      )}
      {modal?.type === "shareScreen" && <ShareScreenModal onClose={closeModal} onStart={handleStartShare} />}
      {modal?.type === "switcher" && <QuickSwitcher items={switcherItems} onClose={closeModal} />}
    </div>
  );
}

function Root() {
  const { user, signIn, signOut } = useAuth();
  return user ? <Workspace onSignOut={signOut} /> : <AuthScreen onAuth={signIn} />;
}

export default function App() {
  return (
    <OverlayProvider>
      <Root />
    </OverlayProvider>
  );
}
