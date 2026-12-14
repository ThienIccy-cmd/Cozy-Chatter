import { useCallback, useMemo, useState } from "react";
import { LogOut } from "lucide-react";
import { OverlayProvider, useOverlay } from "./overlays/OverlayProvider";
import TitleBar from "./components/layout/TitleBar";
import ServerRail from "./components/layout/ServerRail";
import ChannelSidebar from "./components/layout/ChannelSidebar";
import ChatArea from "./components/chat/ChatArea";
import MemberList from "./components/members/MemberList";
import DmSidebar from "./components/home/DmSidebar";
import DmChat from "./components/home/DmChat";
import FriendsPanel from "./components/home/FriendsPanel";
import AuthScreen from "./components/auth/AuthScreen";
import ConfirmDialog from "./components/common/ConfirmDialog";
import CreateServerModal from "./components/modals/CreateServerModal";
import CreateChannelModal from "./components/modals/CreateChannelModal";
import InviteModal from "./components/modals/InviteModal";
import QuickSwitcher from "./components/modals/QuickSwitcher";
import { useAuth } from "./hooks/useAuth";
import { useHome } from "./hooks/useHome";
import { useServers } from "./hooks/useServers";

function Workspace({ onSignOut }) {
  const { toast } = useOverlay();
  const [membersOpen, setMembersOpen] = useState(true);
  // null = no server selected until the player clicks one; "home" = DMs + friends
  const [activeServerId, setActiveServerId] = useState(null);
  const [activeChannels, setActiveChannels] = useState({}); // serverId -> channelId
  // null | { type: "createServer" | "createChannel" | "invite" | "leave" | "switcher", ... }
  const [modal, setModal] = useState(null);

  const home = useHome();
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

  const closeModal = useCallback(() => setModal(null), []);
  const openSwitcher = useCallback(() => setModal({ type: "switcher" }), []);

  const goChannel = useCallback((serverId, channelId) => {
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

  const handleLeaveServer = () => {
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
      <div className="window">
        <div className="sidebar-dock">
          <ServerRail
            servers={servers}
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
              onSignOut={onSignOut}
            />
          ) : (
            <ChannelSidebar
              server={currentServer}
              channels={serverChannels}
              activeChannelId={activeChannel?.id}
              onSelectChannel={(channelId) => goChannel(currentServer.id, channelId)}
              onCreateChannel={(kind) => setModal({ type: "createChannel", serverId: currentServer.id, kind })}
              onInvite={() => setModal({ type: "invite", serverId: currentServer.id })}
              onSettings={() => toast("Cài đặt server sẽ sớm có mặt.", { tone: "info" })}
              onLeave={() => setModal({ type: "leave", serverId: currentServer.id })}
              onVoiceClick={() => toast("Kênh thoại sẽ sớm có mặt.", { tone: "info" })}
            />
          )}
        </div>

        {/* Kept mounted (just hidden) so server chat state survives a trip to DMs */}
        <div className="view" hidden={inHome}>
          {currentServer && activeChannel && (
            <ChatArea
              serverId={currentServer.id}
              channel={activeChannel}
              membersOpen={membersOpen}
              onToggleMembers={() => setMembersOpen((open) => !open)}
            />
          )}
          {membersOpen && <MemberList />}
        </div>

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
