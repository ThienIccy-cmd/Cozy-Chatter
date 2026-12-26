import { useEffect, useRef, useState } from "react";
import {
  AtSign,
  CirclePlus,
  Gift,
  Phone,
  PhoneMissed,
  Pin,
  Search,
  Smile,
  Users,
  Video,
} from "lucide-react";
import { GROUP_WINDOW, formatTime, isSameDay } from "../../utils/time";
import Avatar from "../common/Avatar";
import EmptyState from "../common/EmptyState";
import Tooltip from "../common/Tooltip";
import "./DmChat.css";
import TypingIndicator from "../chat/TypingIndicator";
import { useTyping } from "../../hooks/useTyping";

const DAY = 24 * 60 * 60 * 1000;
const PRESENCE_LABEL = {
  online: "Trực tuyến",
  idle: "Vắng mặt",
  dnd: "Bận",
  offline: "Ngoại tuyến",
};

function stamp(timestamp) {
  const time = formatTime(timestamp);
  if (isSameDay(timestamp, Date.now())) return `Hôm nay lúc ${time}`;
  if (isSameDay(timestamp, Date.now() - DAY)) return `Hôm qua lúc ${time}`;
  return `${new Date(timestamp).toLocaleDateString("vi-VN")} ${time}`;
}

function Header({ conversation, user, onCall }) {
  const isGroup = conversation.kind === "group";

  return (
    <header className="dm-header">
      <div className="dm-header__title">
        {isGroup ? <Users size={14} strokeWidth={1.8} /> : <AtSign size={14} strokeWidth={1.8} />}
        <h1 className="accent-text">{isGroup ? conversation.name : user.name}</h1>
        {!isGroup && (
          <span
            className="dm-header__dot"
            data-presence={user.presence}
            role="img"
            aria-label={PRESENCE_LABEL[user.presence]}
          />
        )}
      </div>

      <div className="dm-header__actions">
        <div className="dm-header__buttons">
          {!isGroup && (
            <>
              <Tooltip label="Gọi thoại">
                <button type="button" aria-label="Gọi thoại" onClick={() => onCall("voice")}>
                  <Phone size={14} strokeWidth={1.8} />
                </button>
              </Tooltip>
              <Tooltip label="Gọi video">
                <button type="button" aria-label="Gọi video" onClick={() => onCall("video")}>
                  <Video size={14} strokeWidth={1.8} />
                </button>
              </Tooltip>
            </>
          )}
          <Tooltip label="Tin đã ghim">
            <button type="button" aria-label="Tin đã ghim">
              <Pin size={14} strokeWidth={1.8} />
            </button>
          </Tooltip>
        </div>

        <label className="dm-header__search">
          <input type="text" placeholder="Tìm kiếm" />
          <Search size={10} strokeWidth={2} aria-hidden="true" />
        </label>
      </div>
    </header>
  );
}

function CallEvent({ message }) {
  return (
    <div className="dm-call">
      <div className="dm-call__card">
        <span className="dm-call__icon">
          <PhoneMissed size={15} strokeWidth={1.8} />
        </span>
        <span className="dm-call__text">
          <span className="dm-call__title">
            {message.kind === "missed" ? "Cuộc gọi thoại nhỡ" : "Cuộc gọi thoại"}
          </span>
          <span className="dm-call__time">{formatTime(message.createdAt)}</span>
        </span>
      </div>
    </div>
  );
}

function Message({ message, author, grouped }) {
  return (
    <article className="dm-message" data-grouped={grouped || undefined}>
      <div className="dm-message__avatar">
        {!grouped && <Avatar user={author} size={36} status={false} />}
      </div>
      <div className="dm-message__body">
        {!grouped && (
          <p className="dm-message__meta">
            <span className="dm-message__author">{author.name}</span>
            <time className="dm-message__time" dateTime={new Date(message.createdAt).toISOString()}>
              {stamp(message.createdAt)}
            </time>
          </p>
        )}
        <p className="dm-message__text">{message.text}</p>
      </div>
    </article>
  );
}

function DmComposer({ roomId, placeholder, onSend }) {
  const [draft, setDraft] = useState("");
  const { typingIds, sendTyping } = useTyping(roomId);
  const canSend = draft.trim().length > 0;

  const submit = () => {
    if (!canSend) return;
    sendTyping(false);
    onSend(draft.trim());
    setDraft("");
  };

  return (
    <div className="dm-composer">
      <TypingIndicator ids={typingIds} />
      <div className="dm-composer__box">
        <button className="dm-composer__round" type="button" aria-label="Đính kèm">
          <CirclePlus size={18} strokeWidth={1.7} />
        </button>

        <input
          className="dm-composer__input"
          type="text"
          placeholder={placeholder}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            sendTyping(event.target.value.trim().length > 0);
          }}
          onKeyDown={(event) => {
            // isComposing: don't send while a Vietnamese IME (Telex/VNI) is still composing
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              submit();
            }
          }}
        />

        <div className="dm-composer__actions">
          <button className="dm-composer__icon" type="button" aria-label="Tặng quà">
            <Gift size={16} strokeWidth={1.7} />
          </button>
          <button className="dm-composer__icon" type="button" aria-label="Biểu tượng cảm xúc">
            <Smile size={16} strokeWidth={1.7} />
          </button>
          <button className="dm-composer__send" type="button" disabled={!canSend} onClick={submit}>
            Gửi
          </button>
        </div>
      </div>
    </div>
  );
}

export default function DmChat({ conversation, people, messages, onSend, onCall }) {
  const endRef = useRef(null);
  const user = conversation.kind === "dm" ? people[conversation.userId] : null;
  const title = conversation.kind === "group" ? conversation.name : user.name;

  // Keep the newest message in view when switching chats or sending
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [conversation.id, messages.length]);

  return (
    <section className="chat dm-chat" aria-label={`Tin nhắn với ${title}`}>
      <Header conversation={conversation} user={user} onCall={onCall} />

      <div className="dm-messages">
        {messages.map((message, index) => {
          if (message.type === "call") return <CallEvent key={message.id} message={message} />;

          const previous = messages[index - 1];
          const grouped =
            previous &&
            !previous.type &&
            previous.authorId === message.authorId &&
            message.createdAt - previous.createdAt < GROUP_WINDOW;

          return (
            <Message
              key={message.id}
              message={message}
              author={people[message.authorId]}
              grouped={grouped}
            />
          );
        })}
        {messages.length === 0 && (
          <EmptyState
            icon={AtSign}
            title={`Cuộc trò chuyện với ${title}`}
            description="Đây là khởi đầu cuộc trò chuyện của hai bạn."
          />
        )}
        <div ref={endRef} />
      </div>

      <DmComposer
        key={conversation.id}
        roomId={conversation.id}
        placeholder={conversation.kind === "group" ? `Nhắn tin tới ${title}` : `Nhắn tin tới @${title}`}
        onSend={onSend}
      />
    </section>
  );
}
