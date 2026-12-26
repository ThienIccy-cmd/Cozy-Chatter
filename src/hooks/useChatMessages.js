import { useCallback, useEffect, useRef, useState } from "react";
import { currentUser } from "../data/session";
import { requireSupabase } from "../lib/supabase";

const PAGE_SIZE = 50;
const MAX_MESSAGES = 100;
const MAX_CHANNELS = 8;
import { uploadAttachment } from "../lib/uploadAttachment";

const channelFor = (storeKey) => storeKey?.split("/")[1] ?? null;
const EMPTY_STORE = {
  messages: [],
  firstUnreadId: null,
  cursor: null,
  hasMore: false,
  loading: true,
  loadingOlder: false,
};

const mapMessage = (row) => ({
  id: row.id,
  authorId: row.author_id,
  text: row.text,
  createdAt: new Date(row.created_at).getTime(),
  editedAt: row.edited_at ? new Date(row.edited_at).getTime() : undefined,
  replyToId: row.reply_to_id,
  attachment: row.attachment,
  sticker: row.sticker,
  pinned: row.pinned,
  type: row.type,
  kind: row.kind,
  reactions: Object.values(
    (row.message_reactions ?? []).reduce((all, reaction) => {
      const item = all[reaction.emoji] ?? { emoji: reaction.emoji, userIds: [] };
      item.userIds.push(reaction.user_id);
      all[reaction.emoji] = item;
      return all;
    }, {}),
  ),
});

const mergeMessages = (...groups) => {
  const byId = new Map();
  groups.forEach((group) => group.forEach((message) => byId.set(message.id, message)));
  return [...byId.values()].sort((a, b) => a.createdAt - b.createdAt);
};

const trimStore = (store) => {
  const messages = store.messages.slice(-MAX_MESSAGES);
  return {
    ...store,
    messages,
    cursor: messages[0]?.createdAt ?? null,
  };
};

export function useChatMessages(storeKey) {
  const [stores, setStores] = useState({});
  const channelId = channelFor(storeKey);
  const cacheOrderRef = useRef([]);
  const activeStoreKeyRef = useRef(storeKey);
  activeStoreKeyRef.current = storeKey;
  const store = stores[storeKey] ?? EMPTY_STORE;

  const touch = useCallback((key) => {
    cacheOrderRef.current = [
      key,
      ...cacheOrderRef.current.filter((item) => item !== key),
    ].slice(0, MAX_CHANNELS);
  }, []);

  const pruneStores = useCallback((all) => {
    const keep = new Set(cacheOrderRef.current);
    return Object.fromEntries(Object.entries(all).filter(([key]) => keep.has(key)));
  }, []);

  useEffect(() => {
    touch(storeKey);
    setStores((all) => pruneStores(all));
  }, [pruneStores, storeKey, touch]);

  const loadLatest = useCallback(async (initial = false) => {
    if (!channelId) return;
    const supabase = requireSupabase();

    if (initial) {
      setStores((all) => ({
        ...all,
        [storeKey]: { ...(all[storeKey] ?? EMPTY_STORE), loading: true },
      }));
    }

    try {
      const [{ data, error }, { data: read, error: readError }] = await Promise.all([
        supabase
          .from("messages")
          .select("*, message_reactions(*)")
          .eq("channel_id", channelId)
          .order("created_at", { ascending: false })
          .limit(PAGE_SIZE),
        supabase
          .from("channel_reads")
          .select("last_read_at")
          .eq("channel_id", channelId)
          .eq("user_id", currentUser.id)
          .maybeSingle(),
      ]);
      if (error || readError) throw error ?? readError;

      const incoming = data.map(mapMessage).reverse();
      const lastRead = read?.last_read_at ? new Date(read.last_read_at).getTime() : 0;

      if (activeStoreKeyRef.current !== storeKey) return;
      setStores((all) => {
        const current = all[storeKey] ?? EMPTY_STORE;
        const messages = mergeMessages(current.messages, incoming).slice(-MAX_MESSAGES);
        const firstUnreadId = messages.find((message) => message.createdAt > lastRead)?.id ?? null;
        const next = trimStore({
          ...current,
          messages,
          firstUnreadId,
          hasMore: current.messages.length > 0 ? current.hasMore : incoming.length === PAGE_SIZE,
          loading: false,
        });
        return pruneStores({ ...all, [storeKey]: next });
      });
    } catch (error) {
      if (activeStoreKeyRef.current !== storeKey) return;
      setStores((all) => ({
        ...all,
        [storeKey]: { ...(all[storeKey] ?? EMPTY_STORE), loading: false },
      }));
      throw error;
    }
  }, [channelId, pruneStores, storeKey]);

  useEffect(() => {
    loadLatest(true).catch(console.error);
    if (!channelId) return undefined;
    const supabase = requireSupabase();
    const realtime = supabase
      .channel(`channel-${channelId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages", filter: `channel_id=eq.${channelId}` },
        () => loadLatest().catch(console.error),
      )
      .subscribe();
    return () => supabase.removeChannel(realtime);
  }, [channelId, loadLatest]);

  const loadOlder = useCallback(async () => {
    if (!channelId || !store.hasMore || !store.cursor || store.loadingOlder) return false;
    setStores((all) => ({
      ...all,
      [storeKey]: { ...(all[storeKey] ?? EMPTY_STORE), loadingOlder: true },
    }));

    try {
      const supabase = requireSupabase();
      const { data, error } = await supabase
        .from("messages")
        .select("*, message_reactions(*)")
        .eq("channel_id", channelId)
        .lt("created_at", new Date(store.cursor).toISOString())
        .order("created_at", { ascending: false })
        .limit(PAGE_SIZE);
      if (error) throw error;

      const incoming = data.map(mapMessage).reverse();
      setStores((all) => {
        const current = all[storeKey] ?? EMPTY_STORE;
        const messages = mergeMessages(incoming, current.messages).slice(-MAX_MESSAGES);
        const next = trimStore({
          ...current,
          messages,
          hasMore: incoming.length === PAGE_SIZE,
          loadingOlder: false,
        });
        return pruneStores({ ...all, [storeKey]: next });
      });
      return incoming.length > 0;
    } catch (error) {
      setStores((all) => ({
        ...all,
        [storeKey]: { ...(all[storeKey] ?? EMPTY_STORE), loadingOlder: false },
      }));
      throw error;
    }
  }, [channelId, pruneStores, store.cursor, store.hasMore, store.loadingOlder, storeKey]);

  const updateMessages = useCallback(
    (change, key = storeKey) => {
      setStores((all) => {
        const current = all[key] ?? EMPTY_STORE;
        const next = trimStore({ ...current, messages: change(current.messages) });
        return pruneStores({ ...all, [key]: next });
      });
    },
    [pruneStores, storeKey],
  );

  const sendMessage = useCallback(
    async ({ text, replyToId, attachment, sticker }, key = storeKey) => {
      const id = crypto.randomUUID();
      const targetChannel = channelFor(key);
      if (!targetChannel) return;
      const message = {
        id,
        authorId: currentUser.id,
        text,
        createdAt: Date.now(),
        replyToId: replyToId ?? null,
        attachment: attachment ?? null,
        sticker: sticker ?? null,
        reactions: [],
        status: "sending",
      };
      updateMessages((messages) => [...messages, message], key);

      const supabase = requireSupabase();
      let uploaded;
      try {
        uploaded = await uploadAttachment(attachment);
      } catch (uploadError) {
        updateMessages((messages) => messages.map((item) => item.id === id ? { ...item, status: "failed" } : item), key);
        throw uploadError;
      }
      // Keep the public link, so a retry does not upload the file twice
      updateMessages((messages) => messages.map((item) => item.id === id ? { ...item, attachment: uploaded } : item), key);
      const { error } = await supabase.from("messages").insert({
        id,
        channel_id: targetChannel,
        author_id: currentUser.id,
        text,
        reply_to_id: replyToId ?? null,
        attachment: uploaded,
        sticker: sticker ?? null,
      });
      if (error) {
        updateMessages((messages) => messages.map((item) => item.id === id ? { ...item, status: "failed" } : item), key);
        throw error;
      }
      updateMessages((messages) => messages.map((item) => item.id === id ? { ...item, status: undefined } : item), key);
    },
    [storeKey, updateMessages],
  );

  const retryMessage = useCallback(
    async (id) => {
      const message = store.messages.find((item) => item.id === id);
      if (!message) return;
      updateMessages((messages) => messages.map((item) => item.id === id ? { ...item, status: "sending" } : item));
      const supabase = requireSupabase();
      let uploaded;
      try {
        uploaded = await uploadAttachment(message.attachment);
      } catch (uploadError) {
        updateMessages((messages) => messages.map((item) => item.id === id ? { ...item, status: "failed" } : item));
        throw uploadError;
      }
      updateMessages((messages) => messages.map((item) => item.id === id ? { ...item, attachment: uploaded } : item));
      const { error } = await supabase.from("messages").insert({
        id,
        channel_id: channelId,
        author_id: currentUser.id,
        text: message.text,
        reply_to_id: message.replyToId,
        attachment: uploaded,
        sticker: message.sticker,
      });
      if (error) {
        updateMessages((messages) => messages.map((item) => item.id === id ? { ...item, status: "failed" } : item));
        throw error;
      }
      updateMessages((messages) => messages.map((item) => item.id === id ? { ...item, status: undefined } : item));
    },
    [channelId, store.messages, updateMessages],
  );

  const receive = useCallback((key, message) => {
    updateMessages((messages) => [...messages, message], key);
  }, [updateMessages]);

  const editMessage = useCallback(async (id, text) => {
    updateMessages((messages) => messages.map((item) => item.id === id ? { ...item, text, editedAt: Date.now() } : item));
    const supabase = requireSupabase();
    const { error } = await supabase.from("messages").update({ text, edited_at: new Date().toISOString() }).eq("id", id);
    if (error) throw error;
  }, [updateMessages]);

  const deleteMessage = useCallback(async (id) => {
    updateMessages((messages) => messages.filter((item) => item.id !== id));
    const supabase = requireSupabase();
    const { error } = await supabase.from("messages").delete().eq("id", id);
    if (error) throw error;
  }, [updateMessages]);

  const togglePin = useCallback(async (id) => {
    const pinned = !store.messages.find((item) => item.id === id)?.pinned;
    updateMessages((messages) => messages.map((item) => item.id === id ? { ...item, pinned } : item));
    const supabase = requireSupabase();
    const { error } = await supabase.from("messages").update({ pinned }).eq("id", id);
    if (error) throw error;
  }, [store.messages, updateMessages]);

  const toggleReaction = useCallback(async (id, emoji) => {
    const message = store.messages.find((item) => item.id === id);
    const existing = message?.reactions.find((reaction) => reaction.emoji === emoji);
    const hasMine = existing?.userIds.includes(currentUser.id);
    updateMessages((messages) =>
      messages.map((item) => {
        if (item.id !== id) return item;
        const reactions = item.reactions
          .map((reaction) =>
            reaction.emoji === emoji
              ? {
                  ...reaction,
                  userIds: hasMine
                    ? reaction.userIds.filter((userId) => userId !== currentUser.id)
                    : [...reaction.userIds, currentUser.id],
                }
              : reaction,
          )
          .filter((reaction) => reaction.userIds.length > 0);
        return {
          ...item,
          reactions: existing
            ? reactions
            : [...reactions, { emoji, userIds: [currentUser.id] }],
        };
      }),
    );

    const supabase = requireSupabase();
    const query = hasMine
      ? supabase.from("message_reactions").delete().eq("message_id", id).eq("user_id", currentUser.id).eq("emoji", emoji)
      : supabase.from("message_reactions").insert({ message_id: id, user_id: currentUser.id, emoji });
    const { error } = await query;
    if (error) throw error;
  }, [store.messages, updateMessages]);

  return {
    messages: store.messages,
    firstUnreadId: store.firstUnreadId,
    hasMore: store.hasMore,
    loading: store.loading,
    loadingOlder: store.loadingOlder,
    loadOlder,
    sendMessage,
    retryMessage,
    receive,
    editMessage,
    deleteMessage,
    togglePin,
    toggleReaction,
  };
}
