import { useMemo, useRef, useState } from "react";
import { Bell, BellOff, Hash, MessageSquareText, Pin, Search, SearchX, Users } from "lucide-react";
import { users } from "../../data/mock";
import { useOverlay } from "../../overlays/OverlayProvider";
import { formatTime } from "../../utils/time";
import AnchoredPopover from "../common/AnchoredPopover";
import Avatar from "../common/Avatar";
import EmptyState from "../common/EmptyState";
import Tooltip from "../common/Tooltip";
import "./ChatHeader.css";

export const NOTIFY_OPTIONS = [
  { id: "all", label: "Tất cả tin nhắn", description: "Báo mọi tin mới trong kênh này." },
  { id: "mentions", label: "Chỉ khi được nhắc", description: "Chỉ báo khi có người @nhắc bạn." },
  { id: "none", label: "Tắt thông báo", description: "Không hiện thẻ hay phát âm báo. Tin chưa đọc vẫn được đếm." },
];

const snippet = (message) => message.text || (message.attachment ? "Ảnh đính kèm" : message.sticker ? "Sticker" : "");

// One lowercase character with accents removed ("Ệ" -> "e", "đ" -> "d"); keeps indexes aligned with the original text
const foldChar = (char) => {
  const folded = char.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace("đ", "d");
  return folded.length === 1 ? folded : char.toLowerCase();
};

function findRange(chars, needle) {
  if (needle.length === 0) return -1;
  const hay = chars.map(foldChar);
  for (let i = 0; i + needle.length <= hay.length; i += 1) {
    if (needle.every((char, j) => hay[i + j] === char)) return i;
  }
  return -1;
}

function Highlighted({ text, start, length }) {
  const chars = [...text];
  return (
    <>
      {start > 0 && "…"}
      {chars.slice(Math.max(0, start - 24), start).join("")}
      <mark>{chars.slice(start, start + length).join("")}</mark>
      {chars.slice(start + length).join("")}
    </>
  );
}

// ---------- Pinned messages ----------
function PinsPopover({ messages, onJump, onUnpin, onClose, anchorRef }) {
  const pinned = messages.filter((message) => message.pinned && !message.type);
  return (
    <AnchoredPopover anchorRef={anchorRef} onClose={onClose} label="Tin đã ghim">
      <div className="apop__head">
        <h2>Tin đã ghim</h2>
        <span className="apop__count">{pinned.length}</span>
      </div>
      <div className="apop__body">
        {pinned.length === 0 ? (
          <EmptyState icon={Pin} title="Chưa có tin nào được ghim" description="Chuột phải vào một tin nhắn rồi chọn “Ghim tin nhắn”." />
        ) : (
          <ul className="hlist">
            {pinned.map((message) => {
              const author = users[message.authorId];
              return (
                <li className="hitem" key={message.id}>
                  <p className="hitem__meta">
                    <Avatar user={author} size={20} status={false} />
                    <strong>{author.name}</strong>
                    <time>{formatTime(message.createdAt)}</time>
                  </p>
                  <p className="hitem__text">{snippet(message)}</p>
                  <p className="hitem__actions">
                    <button type="button" onClick={() => { onClose(); onJump(message.id); }}>Đi tới tin nhắn</button>
                    <button type="button" onClick={() => onUnpin(message.id)}>Bỏ ghim</button>
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </AnchoredPopover>
  );
}

// ---------- Notification setting of this channel ----------
function NotifyPopover({ channelName, value, onChange, onClose, anchorRef }) {
  return (
    <AnchoredPopover anchorRef={anchorRef} onClose={onClose} width={320} label={`Thông báo kênh ${channelName}`}>
      <div className="apop__head"><h2>Thông báo kênh #{channelName}</h2></div>
      <div className="apop__body" role="radiogroup" aria-label="Mức thông báo">
        {NOTIFY_OPTIONS.map((option) => (
          <button key={option.id} className="hopt" type="button" role="radio" aria-checked={value === option.id} onClick={() => onChange(option.id)}>
            <span className="hopt__dot" aria-hidden="true" />
            <span>
              <b>{option.label}</b>
              <small>{option.description}</small>
            </span>
          </button>
        ))}
      </div>
    </AnchoredPopover>
  );
}

// ---------- Search inside this channel ----------
function SearchBox({ messages, onJump }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef(null);

  const needle = useMemo(() => [...query.trim()].map(foldChar), [query]);
  const results = useMemo(() => {
    if (needle.length === 0) return [];
    return messages
      .filter((message) => !message.type && message.text)
      .map((message) => ({ message, start: findRange([...message.text], needle) }))
      .filter((hit) => hit.start >= 0)
      .reverse() // newest first
      .slice(0, 20);
  }, [messages, needle]);

  const select = (hit) => {
    setOpen(false);
    onJump(hit.message.id);
  };

  const handleKeyDown = (event) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (results.length === 0) return;
      setOpen(true);
      setActive((value) => (value + (event.key === "ArrowDown" ? 1 : -1) + results.length) % results.length);
    } else if (event.key === "Enter" && results[active]) {
      event.preventDefault();
      select(results[active]);
    } else if (event.key === "Escape" && (query || open)) {
      event.stopPropagation();
      setQuery("");
      setOpen(false);
    }
  };

  return (
    <>
      <label className="chat-header__search" ref={boxRef} data-popover-anchor>
        <input
          type="text"
          role="combobox"
          aria-label="Tìm trong kênh"
          aria-expanded={open && needle.length > 0}
          aria-controls="channel-search-results"
          aria-activedescendant={open && results[active] ? `search-hit-${results[active].message.id}` : undefined}
          placeholder="Tìm kiếm"
          value={query}
          onChange={(event) => { setQuery(event.target.value); setActive(0); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
        />
        <Search size={14} strokeWidth={1.6} aria-hidden="true" />
      </label>

      {open && needle.length > 0 && (
        <AnchoredPopover anchorRef={boxRef} onClose={() => setOpen(false)} width={380} label="Kết quả tìm kiếm">
          <div className="apop__head">
            <h2>Kết quả</h2>
            <span className="apop__count">{results.length}</span>
          </div>
          <div className="apop__body" id="channel-search-results" role="listbox">
            {results.length === 0 ? (
              <EmptyState icon={SearchX} title="Không tìm thấy tin nhắn nào" description={`Không có tin nào chứa “${query.trim()}” trong kênh này.`} />
            ) : (
              results.map((hit, index) => {
                const author = users[hit.message.authorId];
                return (
                  <div
                    key={hit.message.id}
                    id={`search-hit-${hit.message.id}`}
                    className="shit"
                    role="option"
                    aria-selected={index === active}
                    onMouseMove={() => setActive(index)}
                    onClick={() => select(hit)}
                  >
                    <p className="hitem__meta"><strong>{author.name}</strong><time>{formatTime(hit.message.createdAt)}</time></p>
                    <p className="hitem__text"><Highlighted text={hit.message.text} start={hit.start} length={needle.length} /></p>
                  </div>
                );
              })
            )}
          </div>
        </AnchoredPopover>
      )}
    </>
  );
}

// ---------- Header ----------
export default function ChatHeader({ channel, messages, membersOpen, onToggleMembers, notify, onChangeNotify, onJump, onUnpin }) {
  const { toast } = useOverlay();
  const [open, setOpen] = useState(null); // "pins" | "notify" | null
  const pinRef = useRef(null);
  const notifyRef = useRef(null);
  const toggle = (id) => setOpen((current) => (current === id ? null : id));
  const pinnedCount = messages.filter((message) => message.pinned && !message.type).length;
  const BellIcon = notify === "none" ? BellOff : Bell;

  return (
    <header className="chat-header">
      <div className="chat-header__title">
        <Hash size={18} strokeWidth={1.6} />
        <h1 className="chat-header__name accent-text">{channel.name}</h1>
        {channel.topic && (
          <>
            <span className="chat-header__divider" />
            <p className="chat-header__topic">{channel.topic}</p>
          </>
        )}
      </div>

      <div className="chat-header__actions">
        <Tooltip label="Luồng (sắp có)">
          <button className="chat-header__button" type="button" aria-label="Luồng" aria-disabled="true" onClick={() => toast("Luồng sẽ có ở đợt sau.", { tone: "info" })}>
            <MessageSquareText size={18} strokeWidth={1.6} />
          </button>
        </Tooltip>

        <Tooltip label="Tin đã ghim">
          <button ref={pinRef} className="chat-header__button" type="button" aria-label="Tin đã ghim" aria-haspopup="dialog" aria-expanded={open === "pins"} aria-pressed={open === "pins"} data-popover-anchor data-count={pinnedCount || undefined} onClick={() => toggle("pins")}>
            <Pin size={18} strokeWidth={1.6} />
          </button>
        </Tooltip>

        <Tooltip label="Thông báo kênh">
          <button ref={notifyRef} className="chat-header__button" type="button" aria-label="Thông báo" aria-haspopup="dialog" aria-expanded={open === "notify"} aria-pressed={open === "notify"} data-popover-anchor onClick={() => toggle("notify")}>
            <BellIcon size={18} strokeWidth={1.6} />
          </button>
        </Tooltip>

        <button className="chat-header__button" type="button" aria-label="Thành viên" aria-pressed={membersOpen} onClick={onToggleMembers}>
          <Users size={18} strokeWidth={1.6} />
        </button>

        <SearchBox messages={messages} onJump={onJump} />
      </div>

      {open === "pins" && <PinsPopover anchorRef={pinRef} messages={messages} onJump={onJump} onUnpin={onUnpin} onClose={() => setOpen(null)} />}
      {open === "notify" && <NotifyPopover anchorRef={notifyRef} channelName={channel.name} value={notify} onChange={onChangeNotify} onClose={() => setOpen(null)} />}
    </header>
  );
}
