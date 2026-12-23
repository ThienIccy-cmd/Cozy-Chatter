import { useMemo, useRef, useState } from "react";
import { Check, EllipsisVertical, MessageCircle, Search, Undo2, Users, X } from "lucide-react";
import Avatar from "../common/Avatar";
import EmptyState from "../common/EmptyState";
import "./FriendsPanel.css";

const TABS = [
  { id: "online", label: "Online", heading: "Trực tuyến", empty: ["Chưa có ai trực tuyến", "Bạn bè đang ngoại tuyến sẽ không hiện ở đây."] },
  { id: "all", label: "Tất cả", heading: "Tất cả bạn bè", empty: ["Chưa có bạn bè nào", "Hãy kết nối để bắt đầu trò chuyện."], action: true },
  { id: "pending", label: "Đang chờ", heading: "Đang chờ", empty: ["Không có lời mời nào", "Lời mời kết bạn sẽ xuất hiện ở đây."] },
  { id: "blocked", label: "Chặn", heading: "Đã chặn", empty: ["Bạn chưa chặn ai", "Những người bạn chặn sẽ hiện ở đây."] },
];

function IconButton({ label, onClick, children }) {
  return (
    <button className="friend__button" type="button" aria-label={label} onClick={onClick}>
      {children}
    </button>
  );
}

function FriendRow({ entry, user, tab, actions }) {
  const dimmed = user.presence === "offline";
  const subtitle =
    entry.relation === "pending"
      ? entry.direction === "incoming"
        ? "Muốn kết bạn với bạn"
        : "Đã gửi lời mời"
      : user.activity;

  return (
    <li className="friend">
      <div className="friend__info">
        <Avatar user={user} dimmed={dimmed && tab !== "pending"} status={entry.relation === "friend"} />
        <span className="friend__text">
          <span className="friend__name">{user.name}</span>
          <span className="friend__sub">{subtitle}</span>
        </span>
      </div>

      <div className="friend__actions">
        {entry.relation === "friend" && (
          <>
            <IconButton label={`Nhắn tin cho ${user.name}`} onClick={() => actions.onMessage(user.id)}>
              <MessageCircle size={14} strokeWidth={1.8} />
            </IconButton>
            <IconButton label="Tùy chọn khác">
              <EllipsisVertical size={14} strokeWidth={1.8} />
            </IconButton>
          </>
        )}

        {entry.relation === "pending" && entry.direction === "incoming" && (
          <IconButton label={`Chấp nhận ${user.name}`} onClick={() => actions.onAccept(user.id)}>
            <Check size={14} strokeWidth={2} />
          </IconButton>
        )}

        {entry.relation === "pending" && (
          <IconButton
            label={entry.direction === "incoming" ? `Từ chối ${user.name}` : "Hủy lời mời"}
            onClick={() => actions.onRemove(user.id)}
          >
            <X size={14} strokeWidth={2} />
          </IconButton>
        )}

        {entry.relation === "blocked" && (
          <IconButton label={`Bỏ chặn ${user.name}`} onClick={() => actions.onRemove(user.id)}>
            <Undo2 size={14} strokeWidth={1.8} />
          </IconButton>
        )}
      </div>
    </li>
  );
}

export default function FriendsPanel({
  people,
  friends,
  pendingCount,
  onMessage,
  onAccept,
  onRemove,
  onSendRequest,
}) {
  const [tab, setTab] = useState("online");
  const [query, setQuery] = useState("");
  const [username, setUsername] = useState("");
  const [feedback, setFeedback] = useState(null); // { ok: boolean, text: string }
  const addRef = useRef(null);

  const current = TABS.find((t) => t.id === tab);

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return friends.filter((entry) => {
      const user = people[entry.userId];
      if (needle && !user.name.toLowerCase().includes(needle)) return false;
      if (tab === "online") return entry.relation === "friend" && user.presence !== "offline";
      if (tab === "all") return entry.relation === "friend";
      return entry.relation === tab;
    });
  }, [friends, people, query, tab]);

  const submitRequest = async (event) => {
    event.preventDefault();
    try {
      const error = await onSendRequest(username);
      if (error) {
        setFeedback({ ok: false, text: error });
        return;
      }
      setFeedback({ ok: true, text: `Đã gửi lời mời tới ${username.trim().replace(/^@/, "")}.` });
      setUsername("");
    } catch (error) {
      setFeedback({ ok: false, text: error.message });
    }
  };

  const focusAdd = () => {
    addRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    addRef.current?.focus();
  };

  return (
    <section className="chat friends" aria-label="Bạn bè">
      <header className="friends__header">
        <div className="friends__title">
          <Users size={18} strokeWidth={1.7} />
          <h1 className="accent-text">Bạn bè</h1>
        </div>
        <span className="friends__divider" aria-hidden="true" />

        <nav className="friends__tabs" aria-label="Lọc bạn bè">
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              className="friends__tab"
              type="button"
              data-active={tab === id || undefined}
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
            >
              {label}
              {id === "pending" && pendingCount > 0 && (
                <span className="friends__badge">{pendingCount}</span>
              )}
            </button>
          ))}
          <button className="friends__tab friends__tab--primary" type="button" onClick={focusAdd}>
            Thêm bạn
          </button>
        </nav>
      </header>

      <div className="friends__body">
        <label className="friends__search">
          <Search size={12} strokeWidth={1.8} aria-hidden="true" />
          <input
            type="text"
            placeholder="Tìm kiếm"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>

        <div className="friends__section">
          <h2>
            {current.heading} — {rows.length}
          </h2>
          {rows.length > 0 ? (
            <ul className="friends__list">
              {rows.map((entry) => (
                <FriendRow
                  key={entry.userId}
                  entry={entry}
                  user={people[entry.userId]}
                  tab={tab}
                  actions={{ onMessage, onAccept, onRemove }}
                />
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={Users}
              title={query ? "Không tìm thấy kết quả" : current.empty[0]}
              description={query ? "Thử một từ khóa khác." : current.empty[1]}
              actionLabel={!query && current.action ? "Thêm bạn ngay" : undefined}
              onAction={focusAdd}
            />
          )}
        </div>

        <form className="friends__add" onSubmit={submitRequest}>
          <h2>Thêm bạn</h2>
          <div className="friends__add-row">
            <input
              ref={addRef}
              type="text"
              placeholder="Bạn có thể thêm bạn bè bằng tên người dùng"
              value={username}
              aria-describedby={feedback ? "friends-feedback" : undefined}
              onChange={(event) => {
                setUsername(event.target.value);
                setFeedback(null);
              }}
            />
            <button type="submit">Gửi lời mời</button>
          </div>
          {feedback && (
            <p
              id="friends-feedback"
              className="friends__feedback"
              data-ok={feedback.ok || undefined}
              role="status"
            >
              {feedback.text}
            </p>
          )}
        </form>
      </div>
    </section>
  );
}
