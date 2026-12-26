import { useCallback, useEffect, useMemo, useState } from "react";
import ChatHeader from "./ChatHeader";
import MessageList from "./MessageList";
import Composer from "./Composer";
import ThreadPanel from "./ThreadPanel";
import "./ChatArea.css";

// `chat` is the useChatMessages() result for this channel; it lives in the workspace so
// messages can also arrive in channels that are not on screen.
export default function ChatArea({ storeKey, chat, channel, loading, membersOpen, onToggleMembers, notify, onChangeNotify }) {
  const {
    messages,
    firstUnreadId,
    hasMore,
    loadingOlder,
    loadOlder,
    sendMessage,
    retryMessage,
    editMessage,
    deleteMessage,
    togglePin,
    toggleReaction,
  } = chat;

  // null | { type: "reply" | "edit", message }
  const [mode, setMode] = useState(null);
  const [threadOpen, setThreadOpen] = useState(false);
  const [threadRootId, setThreadRootId] = useState(null);

  // A reply or edit in progress belongs to the channel it was started in
  useEffect(() => setMode(null), [storeKey]);
  useEffect(() => {
    setThreadOpen(false);
    setThreadRootId(null);
  }, [storeKey]);

  const threadRoots = useMemo(() => {
    const byId = new Map(messages.map((message) => [message.id, message]));
    const ids = [...new Set(
      messages
        .map((message) => message.replyToId)
        .filter((id) => id && byId.has(id)),
    )];
    return ids.map((id) => byId.get(id));
  }, [messages]);

  useEffect(() => {
    if (threadOpen && !threadRoots.some((message) => message.id === threadRootId)) {
      setThreadRootId(threadRoots[threadRoots.length - 1]?.id ?? null);
    }
  }, [threadOpen, threadRootId, threadRoots]);

  const toggleThread = useCallback(() => {
    if (!threadOpen && !threadRootId) {
      setThreadRootId(threadRoots[threadRoots.length - 1]?.id ?? null);
    }
    setThreadOpen((open) => !open);
  }, [threadOpen, threadRootId, threadRoots]);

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

  // Scroll a message into view and flash it (used by search and the pinned list)
  const [flashId, setFlashId] = useState(null);
  const jumpTo = useCallback((id) => {
    setFlashId(id);
    // next tick, so a popover that is closing does not fight the scroll
    setTimeout(() => document.getElementById(`msg-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 0);
  }, []);
  useEffect(() => {
    if (!flashId) return undefined;
    const timer = setTimeout(() => setFlashId(null), 1800);
    return () => clearTimeout(timer);
  }, [flashId]);
  useEffect(() => setFlashId(null), [storeKey]);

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
      onRetry: retryMessage,
      onDiscard: deleteMessage,
    }),
    [deleteMessage, toggleReaction, togglePin, retryMessage],
  );

  const sendThreadReply = useCallback(
    (text) => {
      if (threadRootId) sendMessage({ text, replyToId: threadRootId });
    },
    [sendMessage, threadRootId],
  );

  return (
    <section className="chat" aria-label={`Kênh ${channel.name}`}>
      <ChatHeader
        channel={channel}
        messages={messages}
        membersOpen={membersOpen}
        onToggleMembers={onToggleMembers}
        notify={notify}
        onChangeNotify={onChangeNotify}
        onJump={jumpTo}
        onUnpin={togglePin}
        threadOpen={threadOpen}
        onToggleThread={toggleThread}
      />

      <div className="chat__body">
        <div className="chat__main">
          <MessageList
            key={`list-${storeKey}`}
            loading={loading}
            loadingOlder={loadingOlder}
            hasMore={hasMore}
            onLoadOlder={loadOlder}
            flashId={flashId}
            channelName={channel.name}
            messages={messages}
            firstUnreadId={firstUnreadId}
            actions={actions}
          />

          <Composer
            key={`composer-${storeKey}`}
            roomId={storeKey}
            channelName={channel.name}
            mode={mode}
            onSubmit={handleSubmit}
            onSendSticker={handleSticker}
            onCancelMode={() => setMode(null)}
          />
        </div>

        {threadOpen && (
          <ThreadPanel
            rootMessages={threadRoots}
            rootId={threadRootId}
            messages={messages}
            actions={actions}
            onSelectRoot={setThreadRootId}
            onSend={sendThreadReply}
            onClose={() => setThreadOpen(false)}
          />
        )}
      </div>
    </section>
  );
}