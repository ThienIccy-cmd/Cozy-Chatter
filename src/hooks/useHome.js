import { useCallback, useMemo, useState } from "react";
import { currentUser } from "../data/mock";
import {
  initialConversations,
  initialDmMessages,
  initialFriends,
  people,
} from "../data/dm";

let counter = 0;
const newId = (prefix) => `${prefix}-${Date.now()}-${counter++}`;

// State for the "home" screens: friends list, DM list and DM messages.
// Swap the setters for socket / API calls once a backend exists.
export function useHome() {
  const [friends, setFriends] = useState(initialFriends);
  const [conversations, setConversations] = useState(initialConversations);
  const [messages, setMessages] = useState(initialDmMessages);
  const [activeDmId, setActiveDmId] = useState("dm-minh"); // null = friends screen

  const openFriends = useCallback(() => setActiveDmId(null), []);

  const openDm = useCallback((id) => {
    setActiveDmId(id);
    setConversations((list) =>
      list.map((c) => (c.id === id && c.unread ? { ...c, unread: false } : c)),
    );
  }, []);

  // From the friends screen: reuse the existing DM or create one
  const openDmWithUser = useCallback(
    (userId) => {
      const existing = conversations.find((c) => c.kind === "dm" && c.userId === userId);
      if (existing) return openDm(existing.id);

      const id = `dm-${userId}`;
      setConversations((list) => [...list, { id, kind: "dm", userId, unread: false, preview: "" }]);
      setMessages((all) => ({ ...all, [id]: [] }));
      setActiveDmId(id);
    },
    [conversations, openDm],
  );

  const sendMessage = useCallback((dmId, text) => {
    setMessages((all) => ({
      ...all,
      [dmId]: [
        ...(all[dmId] ?? []),
        { id: newId("d"), authorId: currentUser.id, text, createdAt: Date.now() },
      ],
    }));
  }, []);

  const acceptRequest = useCallback((userId) => {
    setFriends((list) =>
      list.map((f) => (f.userId === userId ? { userId, relation: "friend" } : f)),
    );
  }, []);

  const removeRelation = useCallback((userId) => {
    setFriends((list) => list.filter((f) => f.userId !== userId));
  }, []);

  // Returns an error string, or null when the request was sent
  const sendRequest = useCallback(
    (username) => {
      const name = username.trim().replace(/^@/, "");
      if (!name) return "Hãy nhập tên người dùng.";

      const match = Object.values(people).find(
        (p) => p.id !== currentUser.id && p.name.toLowerCase() === name.toLowerCase(),
      );
      if (!match) return `Không tìm thấy người dùng "${name}".`;

      const known = friends.find((f) => f.userId === match.id);
      if (known?.relation === "friend") return `${match.name} đã là bạn bè của bạn.`;
      if (known?.relation === "pending") return `Đã có lời mời với ${match.name}.`;

      setFriends((list) => [
        ...list.filter((f) => f.userId !== match.id),
        { userId: match.id, relation: "pending", direction: "outgoing" },
      ]);
      return null;
    },
    [friends],
  );

  const pendingIncoming = useMemo(
    () => friends.filter((f) => f.relation === "pending" && f.direction === "incoming").length,
    [friends],
  );

  return {
    people,
    friends,
    conversations,
    messages,
    activeDmId,
    pendingIncoming,
    openFriends,
    openDm,
    openDmWithUser,
    sendMessage,
    acceptRequest,
    removeRelation,
    sendRequest,
  };
}
