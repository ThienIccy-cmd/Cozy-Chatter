import { useCallback, useMemo, useState } from "react";
import { Bell, Hash, MessageSquareText, Pin, Search, Users } from "lucide-react";
import { currentChannel } from "../../data/mock";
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
        <h1 className="chat-header__name">{channel.name}</h1>
        <span className="chat-header__divider" />
        <p className="chat-header__topic">{channel.topic}</p>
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

export default function ChatArea({ membersOpen, onToggleMembers }) {
  const {
    messages,
    firstUnreadId,
    sendMessage,
    editMessage,
    deleteMessage,
    togglePin,
    toggleReaction,
  } = useChatMessages();

  // null | { type: "reply" | "edit", message }
  const [mode, setMode] = useState(null);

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
    <section className="chat" aria-label={`Kênh ${currentChannel.name}`}>
      <ChatHeader
        channel={currentChannel}
        membersOpen={membersOpen}
        onToggleMembers={onToggleMembers}
      />

      <MessageList messages={messages} firstUnreadId={firstUnreadId} actions={actions} />

      <Composer
        channelName={currentChannel.name}
        mode={mode}
        onSubmit={handleSubmit}
        onSendSticker={handleSticker}
        onCancelMode={() => setMode(null)}
      />
    </section>
  );
}