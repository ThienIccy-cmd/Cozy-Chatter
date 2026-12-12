import { useCallback, useState } from "react";
import { currentUser, initialMessages, initialUnreadId } from "../data/mock";

let counter = 0;
const newId = () => `m-${Date.now()}-${counter++}`;

export function useChatMessages() {
  const [messages, setMessages] = useState(initialMessages);
  const [firstUnreadId, setFirstUnreadId] = useState(initialUnreadId);

  // Later: send over WebSocket here instead of only updating local state
const sendMessage = useCallback(({ text, replyToId, attachment, sticker }) => {
  setMessages((list) => [
    ...list,
    {
      id: newId(),
      authorId: currentUser.id,
      text,
      createdAt: Date.now(),
      replyToId: replyToId ?? null,
      attachment: attachment ?? null,
      sticker: sticker ?? null, // when a server exists, send only sticker.id
      reactions: [],
    },
  ]);
  setFirstUnreadId(null);
}, []);

  const editMessage = useCallback((id, text) => {
    setMessages((list) =>
      list.map((m) => (m.id === id ? { ...m, text, editedAt: Date.now() } : m)),
    );
  }, []);

  const deleteMessage = useCallback((id) => {
    setMessages((list) => list.filter((m) => m.id !== id));
  }, []);

  const togglePin = useCallback((id) => {
    setMessages((list) =>
      list.map((m) => (m.id === id ? { ...m, pinned: !m.pinned } : m)),
    );
  }, []);

  const toggleReaction = useCallback((id, emoji) => {
    setMessages((list) =>
      list.map((m) => {
        if (m.id !== id) return m;

        const existing = m.reactions.find((r) => r.emoji === emoji);
        if (!existing) {
          return { ...m, reactions: [...m.reactions, { emoji, userIds: [currentUser.id] }] };
        }

        const hasMine = existing.userIds.includes(currentUser.id);
        const userIds = hasMine
          ? existing.userIds.filter((userId) => userId !== currentUser.id)
          : [...existing.userIds, currentUser.id];

        const reactions = m.reactions
          .map((r) => (r.emoji === emoji ? { ...r, userIds } : r))
          .filter((r) => r.userIds.length > 0);

        return { ...m, reactions };
      }),
    );
  }, []);

  return {
    messages,
    firstUnreadId,
    sendMessage,
    editMessage,
    deleteMessage,
    togglePin,
    toggleReaction,
  };
}