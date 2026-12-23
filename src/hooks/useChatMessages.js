import { useCallback, useEffect, useState } from "react";
import { currentUser } from "../data/session";
import { requireSupabase } from "../lib/supabase";

const channelFor = (storeKey) => storeKey?.split("/")[1] ?? null;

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

export function useChatMessages(storeKey) {
  const [stores, setStores] = useState({});
  const channelId = channelFor(storeKey);
  const store = stores[storeKey] ?? { messages: [], firstUnreadId: null };

  const load = useCallback(async () => {
    if (!channelId) return;
    const supabase = requireSupabase();
    const [{ data, error }, { data: read, error: readError }] = await Promise.all([
      supabase
        .from("messages")
        .select("*, message_reactions(*)")
        .eq("channel_id", channelId)
        .order("created_at"),
      supabase
        .from("channel_reads")
        .select("last_read_at")
        .eq("channel_id", channelId)
        .eq("user_id", currentUser.id)
        .maybeSingle(),
    ]);
    if (error || readError) throw error ?? readError;
    const messages = data.map(mapMessage);
    const lastRead = read?.last_read_at ? new Date(read.last_read_at).getTime() : 0;
    const firstUnreadId = messages.find((message) => message.createdAt > lastRead)?.id ?? null;
    setStores((all) => ({ ...all, [storeKey]: { messages, firstUnreadId } }));
  }, [channelId, storeKey]);

  useEffect(() => {
    load().catch(console.error);
    if (!channelId) return undefined;
    const supabase = requireSupabase();
    const realtime = supabase
      .channel(`channel-${channelId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages", filter: `channel_id=eq.${channelId}` },
        () => load().catch(console.error),
      )
      .subscribe();
    return () => supabase.removeChannel(realtime);
  }, [channelId, load]);

  const updateMessages = useCallback(
    (change, key = storeKey) =>
      setStores((all) => {
        const current = all[key] ?? { messages: [], firstUnreadId: null };
        return { ...all, [key]: { ...current, messages: change(current.messages) } };
      }),
    [storeKey],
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
      const { error } = await supabase.from("messages").insert({
        id,
        channel_id: targetChannel,
        author_id: currentUser.id,
        text,
        reply_to_id: replyToId ?? null,
        attachment: attachment ?? null,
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
      const { error } = await supabase.from("messages").insert({
        id,
        channel_id: channelId,
        author_id: currentUser.id,
        text: message.text,
        reply_to_id: message.replyToId,
        attachment: message.attachment,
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
    sendMessage,
    retryMessage,
    receive,
    editMessage,
    deleteMessage,
    togglePin,
    toggleReaction,
  };
}
