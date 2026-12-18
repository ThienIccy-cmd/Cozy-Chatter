import { useCallback, useRef, useState } from "react";
import { currentUser, initialMessages, initialUnreadId } from "../data/mock";

let counter = 0;
const newId = () => `m-${Date.now()}-${counter++}`;

const EMPTY = { messages: [], firstUnreadId: null };
const SEND_DELAY_MS = 600; // how long a message shows "Đang gửi..." before it settles

// Only the starter channel has demo messages; every other channel begins empty
const seedFor = (storeKey) =>
  storeKey === "mono/general"
    ? { messages: initialMessages, firstUnreadId: initialUnreadId }
    : EMPTY;

// storeKey = "<serverId>/<channelId>". Every channel keeps its own messages while this hook stays mounted.
// isOnline() is asked when a send finishes: offline means the message fails and can be retried.
export function useChatMessages(storeKey, isOnline = () => true) {
  const [stores, setStores] = useState({});
  const onlineRef = useRef(isOnline);
  onlineRef.current = isOnline;
  const { messages, firstUnreadId } = stores[storeKey] ?? seedFor(storeKey);

  const update = useCallback(
    (change) =>
      setStores((all) => ({ ...all, [storeKey]: change(all[storeKey] ?? seedFor(storeKey)) })),
    [storeKey],
  );

  const setMessages = useCallback(
    (change) => update((store) => ({ ...store, messages: change(store.messages) })),
    [update],
  );

  // status: "sending" -> (undefined = delivered) | "failed"
  const settle = useCallback((key, id) => {
    setTimeout(() => {
      setStores((all) => {
        const store = all[key];
        if (!store) return all;
        const status = onlineRef.current() ? undefined : "failed";
        return {
          ...all,
          [key]: {
            ...store,
            messages: store.messages.map((m) =>
              m.id === id && m.status === "sending" ? { ...m, status } : m,
            ),
          },
        };
      });
    }, SEND_DELAY_MS);
  }, []);

  // Later: send over WebSocket here instead of only updating local state
  const sendMessage = useCallback(
    ({ text, replyToId, attachment, sticker }, key = storeKey) => {
      const id = newId();
      setStores((all) => {
        const store = all[key] ?? seedFor(key);
        return {
          ...all,
          [key]: {
            messages: [
              ...store.messages,
              {
                id,
                authorId: currentUser.id,
                text,
                createdAt: Date.now(),
                replyToId: replyToId ?? null,
                attachment: attachment ?? null,
                sticker: sticker ?? null, // when a server exists, send only sticker.id
                reactions: [],
                status: "sending",
              },
            ],
            firstUnreadId: null,
          },
        };
      });
      settle(key, id);
    },
    [settle, storeKey],
  );

  const retryMessage = useCallback(
    (id) => {
      setMessages((list) => list.map((m) => (m.id === id ? { ...m, status: "sending" } : m)));
      settle(storeKey, id);
    },
    [setMessages, settle, storeKey],
  );

  // A message from somebody else, possibly in a channel that is not on screen
  const receive = useCallback((key, message) => {
    setStores((all) => {
      const store = all[key] ?? seedFor(key);
      return { ...all, [key]: { ...store, messages: [...store.messages, message] } };
    });
  }, []);

  const editMessage = useCallback(
    (id, text) => {
      setMessages((list) =>
        list.map((m) => (m.id === id ? { ...m, text, editedAt: Date.now() } : m)),
      );
    },
    [setMessages],
  );

  const deleteMessage = useCallback(
    (id) => setMessages((list) => list.filter((m) => m.id !== id)),
    [setMessages],
  );

  const togglePin = useCallback(
    (id) => {
      setMessages((list) => list.map((m) => (m.id === id ? { ...m, pinned: !m.pinned } : m)));
    },
    [setMessages],
  );

  const toggleReaction = useCallback(
    (id, emoji) => {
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
    },
    [setMessages],
  );

  return {
    messages,
    firstUnreadId,
    sendMessage,
    retryMessage,
    receive,
    editMessage,
    deleteMessage,
    togglePin,
    toggleReaction,
  };
}
