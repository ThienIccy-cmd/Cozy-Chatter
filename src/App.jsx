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
import CreateServerWizard from "./components/modals/server-wizard/CreateServerWizard";
import JoinServerModal from "./components/modals/server-wizard/JoinServerModal";
import CreateChannelModal from "./components/modals/CreateChannelModal";
import InviteModal from "./components/modals/InviteModal";
import QuickSwitcher from "./components/modals/QuickSwitcher";
import UserSettings from "./components/settings/UserSettings";
import ServerSettings from "./components/settings/ServerSettings";
import ChannelSettings from "./components/settings/ChannelSettings";
import { currentUser, members, users } from "./data/mock";
import { useAppBadge } from "./hooks/useAppBadge";
import { useAuth } from "./hooks/useAuth";
import { useChatMessages } from "./hooks/useChatMessages";
import { useConnection } from "./hooks/useConnection";
import { useFirstLoad } from "./hooks/useFirstLoad";
import { useIncomingDemo } from "./hooks/useIncomingDemo";
import { useMediaQuery } from "./hooks/useMediaQuery";
import { usePreferences } from "./hooks/usePreferences";
import { useHome } from "./hooks/useHome";
import { useServers } from "./hooks/useServers";
import { useVoice } from "./hooks/useVoice";
import { playNotificationSound } from "./utils/sound";

const NOTIFY_KEY = "cozy-channel-notify";
const loadNotifyMap = () => {
  try {
    return JSON.parse(localStorage.getItem(NOTIFY_KEY)) ?? {};
  } catch {
    return {};
  }
};

const omit = (object, key) => {
  const { [key]: _removed, ...rest } = object;
  return rest;
};

function Workspace({ user, onSignOut, onUpdateProfile }) {
  const { toast } = useOverlay();
  const [membersOpen, setMembersOpen] = useState(true);
  // Narrow windows: the member list (< 1024px) and the whole sidebar (< 768px) become drawers
  const compact = useMediaQuery("(max-width: 1023px)");
  const narrow = useMediaQuery("(max-width: 767px)");
  const [drawer, setDrawer] = useState(null); // "sidebar" | "members" | null
  // null = no server selected until the player clicks one; "home" = DMs + friends
  const [activeServerId, setActiveServerId] = useState(null);
  const [activeChannels, setActiveChannels] = useState({}); // serverId -> channelId
  // null | { type: "createServer" | "createChannel" | "invite" | "leave" | "switcher", ... }
  const [modal, setModal] = useState(null);

  const home = useHome();
  const voice = useVoice();
  const [voiceOpen, setVoiceOpen] = useState(false); // show the call instead of the text chat
  const {
    servers,
    channels,
    roles,
    bans,
    addServer,
    leaveServer,
    reorderServers,
    createChannel,
    updateServer,
    updateChannel,
    deleteChannel,
    saveRoles,
    unban,
  } = useServers();
  const [prefs] = usePreferences();
  // You, as the settings screens and sidebars show you: the mock profile plus what the account knows
  const me = { ...currentUser, email: user.email, bio: user.bio ?? currentUser.bio, avatarUrl: user.avatarUrl ?? null };

  const realServers = servers.filter((server) => server.id !== "home" && server.kind !== "folder");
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
  // Per channel: "all" | "mentions" | "none". Falls back to the server's default, then to "all".
  const [notifyMap, setNotifyMap] = useState(loadNotifyMap);
  const notifyFor = useCallback(
    (key, serverId) => notifyMap[key] ?? servers.find((server) => server.id === serverId)?.defaultNotifications ?? "all",
    [notifyMap, servers],
  );
  const setNotify = useCallback((key, level) => {
    setNotifyMap((current) => {
      const next = { ...current, [key]: level };
      try {
        localStorage.setItem(NOTIFY_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);
  const [notices, setNotices] = useState([]);

  // The channel the person is actually looking at right now
  const viewingKey = inHome || showVoice ? null : storeKey;
  const live = useRef({});
  live.current = { viewingKey, notifyFor, channels, prefs };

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

      const mention =
        text.includes(`@${currentUser.name}`) ||
        text.toLocaleLowerCase("vi").includes(`@${currentUser.role}`.toLocaleLowerCase("vi"));
      setUnread((all) => ({
        ...all,
        [key]: { count: (all[key]?.count ?? 0) + 1, mentions: (all[key]?.mentions ?? 0) + (mention ? 1 : 0) },
      }));

      // Unread is counted above either way; the level only decides whether to nudge you
      const { notifyFor: levelFor, prefs: current } = live.current;
      const level = levelFor(key, serverId);
      if (level === "none" || (level === "mentions" && !mention)) return;

      if (current.notifyDesktop) {
        setNotices((list) =>
          [{ id: `n-${Date.now()}`, storeKey: key, serverId, channelId, channelName: channel.name, authorId, text }, ...list].slice(0, 3),
        );
        // When the window is hidden the in-app card cannot be seen, so also use the system one
        if (typeof Notification !== "undefined" && Notification.permission === "granted" && !document.hasFocus()) {
          try {
            new Notification(`${users[authorId]?.name ?? "Tin nhắn mới"} · #${channel.name}`, { body: text });
          } catch {
            /* some webviews do not support system notifications */
          }
        }
      }
      if (current.notifySound) playNotificationSound();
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
    setNotify(item.storeKey, "none");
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

  // Role colours chosen in Settings > Vai trò và quyền colour names in chat and in the member list
  const serverRoles = currentServer ? roles[currentServer.id] : null;
  useEffect(() => {
    const root = document.documentElement;
    for (const id of ["admin", "mod"]) {
      const color = serverRoles?.find((role) => role.id === id)?.color;
      if (color) root.style.setProperty(`--role-${id}`, color);
      else root.style.removeProperty(`--role-${id}`);
    }
  }, [serverRoles]);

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

  // Drawers close themselves when they stop being needed or when you pick something
  useEffect(() => {
    setDrawer((current) => {
      if (current === "sidebar" && !narrow) return null;
      if (current === "members" && !compact) return null;
      return current;
    });
  }, [narrow, compact]);

  useEffect(() => {
    setDrawer((current) => (current === "sidebar" ? null : current));
  }, [activeServerId, activeChannel?.id, home.activeDmId]);

  useEffect(() => {
    if (!drawer) return undefined;
    const handleKey = (event) => event.key === "Escape" && setDrawer(null);
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [drawer]);

  const membersVisible = compact ? drawer === "members" : membersOpen;
  const toggleMembers = () =>
    compact ? setDrawer((current) => (current === "members" ? null : "members")) : setMembersOpen((open) => !open);

  const closeModal = useCallback(() => setModal(null), []);

  // Friends you can invite while creating a server
  const inviteFriends = home.friends.filter((entry) => entry.relation === "friend").map((entry) => home.people[entry.userId]);

  // Targets of the settings modals (looked up at render, so a deleted channel just closes its screen)
  const settingsServer = modal?.serverId ? servers.find((server) => server.id === modal.serverId) : null;
  const settingsChannel =
    modal?.type === "channelSettings" ? channels[modal.serverId]?.find((item) => item.id === modal.channelId) : null;

  const removeChannel = (serverId, channel) => {
    if (voice.session?.channelId === channel.id) {
      voice.leave();
      setVoiceOpen(false);
    }
    deleteChannel(serverId, channel.id);
    toast(`Đã xóa channel ${channel.kind === "text" ? "#" : ""}${channel.name}`);
  };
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

  const handleCreateServer = (config) => {
    const { server, firstChannel } = addServer(config);
    setModal(null);
    goChannel(server.id, firstChannel.id);

    if (config.welcome) {
      const about = config.description ? `\n${config.description}` : "";
      chat.receive(`${server.id}/${firstChannel.id}`, {
        id: `welcome-${server.id}`,
        authorId: "system",
        text: `👋 Chào mừng đến với **${config.name}**!${about}\nĐây là điểm khởi đầu của server. Bấm tên server ở góc trên bên trái và chọn “Mời mọi người” để rủ bạn bè vào.`,
        createdAt: Date.now(),
        replyToId: null,
        attachment: null,
        sticker: null,
        reactions: [],
      });
    }

    toast(`Đã tạo máy chủ “${config.name}”`);
    if (config.invited.length > 0) toast(`Đã gửi lời mời cho ${config.invited.length} người`);
  };

  const handleJoinServer = (preview) => {
    const { server, firstChannel } = addServer({
      name: preview.name,
      description: preview.description,
      accent: preview.accent,
      templateId: "community",
      privacy: "public",
    });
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
      <TitleBar
        onOpenSwitcher={openSwitcher}
        onToggleMenu={narrow ? () => setDrawer((current) => (current === "sidebar" ? null : "sidebar")) : undefined}
        menuOpen={drawer === "sidebar"}
      />
      <ConnectionBanner state={connection.state} onRetry={connection.retry} />
      <div className="window">
        <div className="sidebar-dock" data-narrow={narrow || undefined} data-open={drawer === "sidebar" || undefined}>
          <ServerRail
            servers={railServers}
            activeId={activeServerId}
            onSelect={setActiveServerId}
            onAdd={() => setModal({ type: "createServer" })}
            onReorder={reorderServers}
          />
          {inHome ? (
            <DmSidebar
              people={home.people}
              conversations={home.conversations}
              activeDmId={home.activeDmId}
              onOpenFriends={home.openFriends}
              onOpenDm={home.openDm}
              onOpenSettings={() => setModal({ type: "userSettings" })}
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
              onSettings={() => setModal({ type: "serverSettings", serverId: currentServer.id })}
              onChannelSettings={(channel) => setModal({ type: "channelSettings", serverId: currentServer.id, channelId: channel.id })}
              user={me}
              muted={voice.selfMuted}
              deafened={voice.deafened}
              onToggleMute={toggleMute}
              onToggleDeafen={toggleDeafen}
              onOpenUserSettings={() => setModal({ type: "userSettings" })}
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

        {narrow && drawer === "sidebar" && <div className="drawer-scrim" aria-hidden="true" onClick={() => setDrawer(null)} />}

        {/* Kept mounted (just hidden) so server chat state survives a trip to DMs */}
        <div className="view" hidden={inHome || showVoice}>
          {currentServer && activeChannel && (
            <ChatArea
              storeKey={storeKey}
              chat={chat}
              loading={loadingMessages}
              channel={activeChannel}
              membersOpen={membersVisible}
              onToggleMembers={toggleMembers}
              notify={notifyFor(storeKey, currentServer.id)}
              onChangeNotify={(level) => setNotify(storeKey, level)}
            />
          )}
          {!compact && membersOpen && <MemberList />}
        </div>

        {compact && drawer === "members" && !inHome && !showVoice && (
          <>
            <div className="drawer-scrim" aria-hidden="true" onClick={() => setDrawer(null)} />
            <div className="drawer drawer--right">
              <MemberList />
            </div>
          </>
        )}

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
        <CreateServerWizard
          ownerName={currentUser.name}
          friends={inviteFriends}
          onClose={closeModal}
          onCreate={handleCreateServer}
          onSwitchToJoin={() => setModal({ type: "joinServer" })}
        />
      )}
      {modal?.type === "joinServer" && (
        <JoinServerModal
          servers={realServers}
          onClose={closeModal}
          onJoin={handleJoinServer}
          onOpenExisting={(server) => {
            setModal(null);
            setActiveServerId(server.id);
          }}
          onSwitchToCreate={() => setModal({ type: "createServer" })}
        />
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
      {modal?.type === "userSettings" && (
        <UserSettings user={me} onUpdateProfile={onUpdateProfile} onSignOut={onSignOut} onClose={closeModal} />
      )}
      {modal?.type === "serverSettings" && settingsServer && (
        <ServerSettings
          server={settingsServer}
          channels={channels[settingsServer.id] ?? []}
          roles={roles[settingsServer.id] ?? []}
          bans={bans[settingsServer.id] ?? []}
          members={members}
          onSave={({ roles: nextRoles, ...patch }) => {
            updateServer(settingsServer.id, patch);
            saveRoles(settingsServer.id, nextRoles);
          }}
          onEditChannel={(channel) => setModal({ type: "channelSettings", serverId: settingsServer.id, channelId: channel.id })}
          onCreateChannel={(kind) => setModal({ type: "createChannel", serverId: settingsServer.id, kind })}
          onDeleteChannel={(channel) => removeChannel(settingsServer.id, channel)}
          onUnban={(banId) => {
            unban(settingsServer.id, banId);
            toast("Đã gỡ ban");
          }}
          onDeleteServer={() => {
            if (voice.session?.serverId === settingsServer.id) {
              voice.leave();
              setVoiceOpen(false);
            }
            leaveServer(settingsServer.id);
            setModal(null);
            setActiveServerId("home");
            toast("Đã xóa server");
          }}
          onClose={closeModal}
        />
      )}
      {modal?.type === "channelSettings" && settingsChannel && (
        <ChannelSettings
          channel={settingsChannel}
          roles={roles[modal.serverId] ?? []}
          existingNames={(channels[modal.serverId] ?? []).map((item) => item.name)}
          onSave={(patch) => updateChannel(modal.serverId, settingsChannel.id, patch)}
          onDelete={() => {
            removeChannel(modal.serverId, settingsChannel);
            setModal(null);
          }}
          onClose={closeModal}
        />
      )}
      {modal?.type === "shareScreen" && <ShareScreenModal onClose={closeModal} onStart={handleStartShare} />}
      {modal?.type === "switcher" && <QuickSwitcher items={switcherItems} onClose={closeModal} />}
    </div>
  );
}

function Root() {
  const { user, signIn, signOut, updateProfile } = useAuth();
  return user ? <Workspace user={user} onSignOut={signOut} onUpdateProfile={updateProfile} /> : <AuthScreen onAuth={signIn} />;
}

export default function App() {
  return (
    <OverlayProvider>
      <Root />
    </OverlayProvider>
  );
}
