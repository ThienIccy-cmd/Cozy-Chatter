import { useEffect, useRef, useState } from "react";
import { MessageSquare, Volume2, X } from "lucide-react";
import { users } from "../../data/session";
import Avatar from "../common/Avatar";
import MessageText from "../chat/MessageText";
import "./NotificationStack.css";

const AUTO_CLOSE_MS = 8000;

function NotificationCard({ item, onOpen, onReply, onMute, onDismiss }) {
  const [paused, setPaused] = useState(false);
  const [reply, setReply] = useState("");
  const author = users[item.authorId];
  const inputRef = useRef(null);

  // Close by itself, but not while the pointer or keyboard focus is on the card
  useEffect(() => {
    if (paused) return undefined;
    const timer = setTimeout(() => onDismiss(item.id), AUTO_CLOSE_MS);
    return () => clearTimeout(timer);
  }, [paused, item.id, onDismiss]);

  const send = () => {
    const text = reply.trim();
    if (!text) return;
    onReply(item, text);
  };

  return (
    <article
      className="notice"
      aria-label={`Tin nhắn mới từ ${author.name} trong ${item.channelName}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setPaused(false)}
      onKeyDown={(event) => event.key === "Escape" && onDismiss(item.id)}
    >
      <header className="notice__head">
        <span className="notice__badge"><MessageSquare size={12} strokeWidth={1.8} /></span>
        <span className="notice__channel"># {item.channelName}</span>
        <button type="button" aria-label="Tắt thông báo kênh này" onClick={() => onMute(item)}>
          <Volume2 size={14} strokeWidth={1.8} />
        </button>
        <button type="button" aria-label="Đóng thông báo" onClick={() => onDismiss(item.id)}>
          <X size={14} strokeWidth={1.8} />
        </button>
      </header>

      <button className="notice__body" type="button" onClick={() => onOpen(item)}>
        <Avatar user={author} size={36} status={false} />
        <span className="notice__text">
          <span className="notice__author">{author.name}</span>
          <span className="notice__message"><MessageText text={item.text} /></span>
        </span>
      </button>

      <input
        ref={inputRef}
        className="notice__reply"
        type="text"
        placeholder="Trả lời nhanh..."
        aria-label={`Trả lời ${author.name}`}
        value={reply}
        onChange={(event) => setReply(event.target.value)}
        onKeyDown={(event) => {
          // isComposing: do not send while a Vietnamese IME is still composing
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            send();
          }
        }}
      />
    </article>
  );
}

// Newest card first, stacked under the title bar
export default function NotificationStack({ items, ...handlers }) {
  if (items.length === 0) return null;
  return (
    <div className="notice-stack" role="region" aria-label="Thông báo tin nhắn mới">
      {items.map((item) => (
        <NotificationCard key={item.id} item={item} {...handlers} />
      ))}
    </div>
  );
}
