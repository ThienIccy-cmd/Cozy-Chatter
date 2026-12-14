import { useEffect, useMemo, useState } from "react";
import { Headphones, HeadphoneOff, LogOut, Mic, MicOff, Plus, Search, Users } from "lucide-react";
import { currentUser } from "../../data/mock";
import { useOverlay } from "../../overlays/OverlayProvider";
import Avatar from "../common/Avatar";
import Tooltip from "../common/Tooltip";
import "./DmSidebar.css";

function GroupAvatar({ members }) {
  const [first, second] = members;
  return (
    <span className="dm-group-avatar" aria-hidden="true">
      <span className="dm-group-avatar__item dm-group-avatar__item--top">
        <Avatar user={first} size={24} status={false} />
      </span>
      <span className="dm-group-avatar__item dm-group-avatar__item--bottom">
        <Avatar user={second} size={24} status={false} />
      </span>
    </span>
  );
}

function ConversationRow({ conversation, people, active, onOpen }) {
  const isGroup = conversation.kind === "group";
  const user = isGroup ? null : people[conversation.userId];
  const name = isGroup ? conversation.name : user.name;
  const subtitle = isGroup ? `${conversation.memberIds.length + 1} thành viên` : conversation.preview;
  const offline = user?.presence === "offline";

  return (
    <button
      className="dm-row"
      type="button"
      data-active={active || undefined}
      data-unread={conversation.unread || undefined}
      data-offline={offline || undefined}
      aria-current={active || undefined}
      onClick={() => onOpen(conversation.id)}
    >
      {conversation.unread && <span className="dm-row__indicator" aria-hidden="true" />}

      {isGroup ? (
        <GroupAvatar members={conversation.memberIds.slice(0, 2).map((id) => people[id])} />
      ) : (
        <Avatar user={user} dot={12} dimmed={offline} />
      )}

      <span className="dm-row__text">
        <span className="dm-row__name">{name}</span>
        {subtitle && <span className="dm-row__sub">{subtitle}</span>}
      </span>
    </button>
  );
}

export default function DmSidebar({
  people,
  conversations,
  activeDmId,
  onOpenFriends,
  onOpenDm,
  onSignOut,
}) {
  const { toast } = useOverlay();
  const [query, setQuery] = useState("");
  const [muted, setMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return conversations;
    return conversations.filter((c) => {
      const name = c.kind === "group" ? c.name : people[c.userId].name;
      return name.toLowerCase().includes(needle);
    });
  }, [conversations, people, query]);

  const toggleMute = () => {
    setMuted((value) => {
      toast(value ? "Đã bật micro" : "Đã tắt micro", { tone: "info" });
      return !value;
    });
  };

  // Ctrl+M mutes the mic while the DM screen is open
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

  const MicIcon = muted ? MicOff : Mic;
  const HeadphoneIcon = deafened ? HeadphoneOff : Headphones;

  return (
    <aside className="dm-sidebar" aria-label="Tin nhắn trực tiếp">
      <div className="dm-sidebar__search">
        <label className="dm-search">
          <Search size={12} strokeWidth={1.8} aria-hidden="true" />
          <input
            type="text"
            placeholder="Tìm cuộc trò chuyện"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      </div>

      <div className="dm-sidebar__list">
        <button
          className="dm-friends"
          type="button"
          data-active={activeDmId === null || undefined}
          aria-current={activeDmId === null ? "page" : undefined}
          onClick={onOpenFriends}
        >
          <Users size={18} strokeWidth={1.7} aria-hidden="true" />
          <span>Bạn bè</span>
        </button>

        <div className="dm-sidebar__heading">
          <h2>Tin nhắn trực tiếp</h2>
          <button type="button" aria-label="Tạo tin nhắn mới" onClick={onOpenFriends}>
            <Plus size={14} strokeWidth={1.8} />
          </button>
        </div>

        {visible.map((conversation) => (
          <ConversationRow
            key={conversation.id}
            conversation={conversation}
            people={people}
            active={conversation.id === activeDmId}
            onOpen={onOpenDm}
          />
        ))}

        {visible.length === 0 && <p className="dm-sidebar__empty">Không có cuộc trò chuyện nào.</p>}
      </div>

      <footer className="dm-user">
        <div className="dm-user__info">
          <Avatar user={currentUser} size={32} dot={10} />
          <span className="dm-user__text">
            <span className="dm-user__name">{currentUser.name}</span>
            <span className="dm-user__status">#{currentUser.status}</span>
          </span>
        </div>

        <div className="dm-user__actions">
          <Tooltip label={muted ? "Bật micro (Ctrl+M)" : "Tắt micro (Ctrl+M)"}>
            <button
              type="button"
              aria-label={muted ? "Bật micro" : "Tắt micro"}
              aria-pressed={muted}
              onClick={toggleMute}
            >
              <MicIcon size={14} strokeWidth={1.8} />
            </button>
          </Tooltip>
          <Tooltip label={deafened ? "Bật âm thanh" : "Tắt âm thanh"}>
            <button
              type="button"
              aria-label={deafened ? "Bật âm thanh" : "Tắt âm thanh"}
              aria-pressed={deafened}
              onClick={() => setDeafened((v) => !v)}
            >
              <HeadphoneIcon size={14} strokeWidth={1.8} />
            </button>
          </Tooltip>
          <Tooltip label="Đăng xuất">
            <button type="button" aria-label="Đăng xuất" onClick={onSignOut}>
              <LogOut size={14} strokeWidth={1.8} />
            </button>
          </Tooltip>
        </div>
      </footer>
    </aside>
  );
}
