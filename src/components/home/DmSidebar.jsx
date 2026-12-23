import { useMemo, useState } from "react";
import { Plus, Search, Users } from "lucide-react";
import { currentUser } from "../../data/session";
import Avatar from "../common/Avatar";
import UserPanel from "../common/UserPanel";
import "./DmSidebar.css";

function GroupAvatar({ members }) {
  const [first, second] = members;
  return (
    <span className="dm-group-avatar" aria-hidden="true">
      <span className="dm-group-avatar__item dm-group-avatar__item--top">
        <Avatar user={first} size={22} status={false} />
      </span>
      <span className="dm-group-avatar__item dm-group-avatar__item--bottom">
        <Avatar user={second} size={22} status={false} />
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
  onOpenSettings,
  muted,
  deafened,
  onToggleMute,
  onToggleDeafen,
  onSettings,
}) {
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return conversations;
    return conversations.filter((c) => {
      const name = c.kind === "group" ? c.name : people[c.userId].name;
      return name.toLowerCase().includes(needle);
    });
  }, [conversations, people, query]);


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

      <UserPanel
        user={currentUser}
        muted={muted}
        deafened={deafened}
        onToggleMute={onToggleMute}
        onToggleDeafen={onToggleDeafen}
        onOpenSettings={onOpenSettings}
      />
    </aside>
  );
}
