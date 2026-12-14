import { useCallback, useEffect, useMemo, useState } from "react";
import { Bell, Hash, MessageSquareText, Pin, Search, Users } from "lucide-react";
import { useChatMessages } from "../../hooks/useChatMessages";
import MessageList from "./MessageList";
import Composer from "./Composer";
import "./ChatArea.css";

const HEADER_BUTTONS = [
  { label: "Luồng", icon: MessageSquareText },
  { label: "Tin đã ghim", icon: Pin },
  { label: "Thông báo", icon: Bell },
];

function ChatHeader({ channel, membersOpen, onToggleMembers }) {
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
        {HEADER_BUTTONS.map(({ label, icon: Icon }) => (
          <button key={label} className="chat-header__button" aria-label={label}>
            <Icon size={18} strokeWidth={1.6} />
          </button>
        ))}

        <button
          className="chat-header__button"
          aria-label="Thành viên"
          aria-pressed={membersOpen}
          onClick={onToggleMembers}
        >
          <Users size={18} strokeWidth={1.6} />
        </button>

        <button className="chat-header__search">
          Tìm kiếm
          <Search size={14} strokeWidth={1.6} />
        </button>
      </div>
    </header>
  );
}

export default function ChatArea({ serverId, channel, membersOpen, onToggleMembers }) {
  const storeKey = `${serverId}/${channel.id}`;
  const {
    messages,
    firstUnreadId,
    sendMessage,
    editMessage,
    deleteMessage,
    togglePin,
    toggleReaction,
  } = useChatMessages(storeKey);

  // null | { type: "reply" | "edit", message }
  const [mode, setMode] = useState(null);

  // A reply or edit in progress belongs to the channel it was started in
  useEffect(() => setMode(null), [storeKey]);

  const handleSubmit = useCallback(
    ({ text, attachment }) => {
      if (mode?.type === "edit") {
        editMessage(mode.message.id, text);
      } else {
        sendMessage({ text, attachment, replyToId: mode?.message.id });
      }
      setMode(null);
    },
    [mode, editMessage, sendMessage],
  );

  const handleSticker = useCallback(
    (sticker) => {
      sendMessage({
        text: "",
        sticker,
        replyToId: mode?.type === "reply" ? mode.message.id : undefined,
      });
      setMode(null);
    },
    [mode, sendMessage],
  );

  const actions = useMemo(
    () => ({
      onReply: (message) => setMode({ type: "reply", message }),
      onEdit: (message) => setMode({ type: "edit", message }),
      onDelete: (id) => {
        deleteMessage(id);
        setMode((current) => (current?.message.id === id ? null : current));
      },
      onReact: toggleReaction,
      onPin: togglePin,
    }),
    [deleteMessage, toggleReaction, togglePin],
  );

  return (
    <section className="chat" aria-label={`Kênh ${channel.name}`}>
      <ChatHeader
        channel={channel}
        membersOpen={membersOpen}
        onToggleMembers={onToggleMembers}
      />

      <MessageList key={`list-${storeKey}`} channelName={channel.name} messages={messages} firstUnreadId={firstUnreadId} actions={actions} />

      <Composer
        key={`composer-${storeKey}`}
        channelName={channel.name}
        mode={mode}
        onSubmit={handleSubmit}
        onSendSticker={handleSticker}
        onCancelMode={() => setMode(null)}
      />
    </section>
  );
}