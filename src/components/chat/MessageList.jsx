import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, Hash } from "lucide-react";
import { currentUser } from "../../data/session";
import { formatDay, GROUP_WINDOW, isSameDay } from "../../utils/time";
import EmptyState from "../common/EmptyState";
import { MessageSkeleton } from "../common/Skeleton";
import MessageItem from "./MessageItem";
import "./MessageList.css";

// Turns the message array into rows: day separators, "new" divider, messages
function buildRows(messages, firstUnreadId) {
  const rows = [];
  let previous = null;

  for (const message of messages) {
    const newDay = !previous || !isSameDay(previous.createdAt, message.createdAt);

    if (newDay) {
      rows.push({ type: "day", key: `day-${message.id}`, label: formatDay(message.createdAt) });
    }
    if (message.id === firstUnreadId) {
      rows.push({ type: "unread", key: "unread" });
    }

    const grouped =
      !!previous &&
      !newDay &&
      message.id !== firstUnreadId &&
      !message.replyToId &&
      previous.authorId === message.authorId &&
      message.createdAt - previous.createdAt < GROUP_WINDOW;

    rows.push({ type: "message", key: message.id, message, grouped });
    previous = message;
  }

  return rows;
}

export default function MessageList({ messages, firstUnreadId, actions, channelName, loading, loadingOlder, hasMore, onLoadOlder, flashId }) {
  const scrollerRef = useRef(null);
  const atBottomRef = useRef(true);
  const pendingOlderRef = useRef(null);
  const [showJump, setShowJump] = useState(false);

  const rows = useMemo(() => buildRows(messages, firstUnreadId), [messages, firstUnreadId]);
  const byId = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages]);

  const scrollToBottom = useCallback((behavior = "auto") => {
    const el = scrollerRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  // Start at the newest message
  useLayoutEffect(() => {
    scrollToBottom();
  }, [scrollToBottom]);

  useLayoutEffect(() => {
    const el = scrollerRef.current;
    const pending = pendingOlderRef.current;
    if (!el || !pending) return;
    pendingOlderRef.current = null;
    el.scrollTop = pending.top + (el.scrollHeight - pending.height);
  }, [messages]);

  // Follow new messages when you sent them or you were already at the bottom
  const lastMessage = messages[messages.length - 1];
  useEffect(() => {
    if (!lastMessage) return;
    if (lastMessage.authorId === currentUser.id || atBottomRef.current) {
      scrollToBottom("smooth");
    } else {
      setShowJump(true);
    }
  }, [lastMessage?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleScroll = () => {
    const el = scrollerRef.current;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    atBottomRef.current = distance < 80;
    setShowJump(distance > 240);

    if (el.scrollTop < 80 && hasMore && !loadingOlder) {
      pendingOlderRef.current = { height: el.scrollHeight, top: el.scrollTop };
      onLoadOlder().then((loaded) => {
        if (!loaded) pendingOlderRef.current = null;
      }).catch((error) => {
        pendingOlderRef.current = null;
        console.error(error);
      });
    }
  };

  return (
    <div className="message-list-wrap">
      <div
        className="message-list"
        ref={scrollerRef}
        onScroll={handleScroll}
        role="log"
        aria-label={`Tin nhắn trong #${channelName}`}
        aria-busy={loading || undefined}
      >
        {loading && <MessageSkeleton rows={4} />}
        {loadingOlder && <div className="message-list__older">Đang tải tin nhắn cũ…</div>}

        {!loading && rows.length === 0 && (
          <EmptyState
            icon={Hash}
            title={`Chào mừng đến với #${channelName}`}
            description="Đây là điểm khởi đầu của kênh này."
          />
        )}

        {!loading && rows.map((row) => {
          if (row.type === "day") {
            return (
              <div className="separator" role="separator" key={row.key}>
                <span className="separator__line" />
                <span className="separator__label">{row.label}</span>
                <span className="separator__line" />
              </div>
            );
          }

          if (row.type === "unread") {
            return (
              <div className="separator separator--unread" role="separator" key={row.key}>
                <span className="separator__line" />
                <span className="separator__label">MỚI</span>
              </div>
            );
          }

          return (
            <MessageItem
              key={row.key}
              message={row.message}
              grouped={row.grouped}
              flash={row.message.id === flashId}
              replyTarget={row.message.replyToId ? byId.get(row.message.replyToId) : undefined}
              {...actions}
            />
          );
        })}
      </div>

      {showJump && (
        <button className="jump-button" onClick={() => scrollToBottom("smooth")}>
          Nhảy xuống tin mới nhất
          <ArrowDown size={15} strokeWidth={1.6} />
        </button>
      )}
    </div>
  );
}