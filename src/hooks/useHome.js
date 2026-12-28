import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { currentUser, setSessionUsers } from "../data/session";
import { requireSupabase } from "../lib/supabase";
import { useProfileSync } from "./useProfileSync";

const mapProfile = (row) => ({
  id: row.id,
  name: row.name,
  initial: row.initial,
  presence: row.presence,
  activity: row.status,
  customStatusEmoji: row.custom_status_emoji,
  customStatusText: row.custom_status_text,
  avatarUrl: row.avatar_url,
  bannerUrl: row.banner_url,
});

const mapMessage = (row) => ({
  id: row.id,
  authorId: row.author_id,
  text: row.text,
  createdAt: new Date(row.created_at).getTime(),
  type: row.type,
  kind: row.kind,
});

export function useHome() {
  const [people, setPeople] = useState({});
  const [friends, setFriends] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState({});
  const [activeDmId, setActiveDmId] = useState(null);
  const [notes, setNotes] = useState({});
  const unreadRef = useRef(new Set()); // survives reloads of the conversation list

  const setUnreadFlag = useCallback((id, unread) => {
    if (unread) unreadRef.current.add(id);
    else unreadRef.current.delete(id);
    setConversations((list) =>
      list.map((conversation) => conversation.id === id && conversation.unread !== unread
        ? { ...conversation, unread }
        : conversation),
    );
  }, []);

  const load = useCallback(async () => {
    const supabase = requireSupabase();
    const [
      { data: profiles, error: profilesError },
      { data: friendships, error: friendshipsError },
      { data: noteRows, error: notesError },
    ] =
      await Promise.all([
        supabase.from("profiles").select("*"),
        supabase.from("friendships").select("*"),
        supabase.from("profile_notes").select("target_id,note"),
      ]);
    if (profilesError || friendshipsError || notesError) {
      throw profilesError ?? friendshipsError ?? notesError;
    }

    const profileMap = Object.fromEntries(profiles.map((profile) => [profile.id, mapProfile(profile)]));
    setPeople(profileMap);
    setSessionUsers(profileMap);
    setFriends(
      friendships.map((friendship) => ({
        userId: friendship.requester_id === currentUser.id ? friendship.addressee_id : friendship.requester_id,
        relation: friendship.status,
        direction: friendship.requester_id === currentUser.id ? "outgoing" : "incoming",
      })),
    );
    setNotes(Object.fromEntries(noteRows.map((row) => [row.target_id, row.note])));

    const { data: membershipRows, error: membershipError } = await supabase
      .from("conversation_members")
      .select("conversation_id, conversations(*)")
      .eq("user_id", currentUser.id);
    if (membershipError) throw membershipError;
    const conversationIds = membershipRows.map((item) => item.conversation_id);

    if (conversationIds.length === 0) {
      setConversations([]);
      setMessages({});
      setActiveDmId(null);
      return;
    }

    const [{ data: memberRows, error: memberError }, { data: messageRows, error: messageError }] =
      await Promise.all([
        supabase.from("conversation_members").select("conversation_id,user_id").in("conversation_id", conversationIds),
        supabase.from("messages").select("*").in("conversation_id", conversationIds).order("created_at"),
      ]);
    if (memberError || messageError) throw memberError ?? messageError;

    const messageMap = Object.fromEntries(conversationIds.map((id) => [id, []]));
    messageRows.forEach((row) => messageMap[row.conversation_id]?.push(mapMessage(row)));

    const conversationList = membershipRows.map((item) => {
      const row = item.conversations;
      const members = memberRows.filter((member) => member.conversation_id === row.id);
      const other = members.find((member) => member.user_id !== currentUser.id);
      const last = messageMap[row.id]?.at(-1);
      return {
        id: row.id,
        kind: row.kind,
        name: row.name,
        userId: row.kind === "dm" ? other?.user_id : undefined,
        memberIds: row.kind === "group" ? members.map((member) => member.user_id) : undefined,
        unread: unreadRef.current.has(row.id),
        preview: last?.text ?? "",
      };
    });

    setConversations(conversationList);
    setMessages(messageMap);
    setActiveDmId((current) => current ?? conversationList[0]?.id ?? null);
  }, []);

  useProfileSync(load);

  useEffect(() => {
    load().catch(console.error);
    const supabase = requireSupabase();
    const realtime = supabase
      .channel("home-data")
      .on("postgres_changes", { event: "*", schema: "public", table: "friendships" }, () => load().catch(console.error))
      .on("postgres_changes", { event: "*", schema: "public", table: "conversation_members" }, () => load().catch(console.error))
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => load().catch(console.error))
      .subscribe();
    return () => supabase.removeChannel(realtime);
  }, [load]);

  const openFriends = useCallback(() => setActiveDmId(null), []);

  const openDm = useCallback((id) => {
    setActiveDmId(id);
    setUnreadFlag(id, false);
  }, [setUnreadFlag]);

  const openDmWithUser = useCallback(async (userId) => {
    const existing = conversations.find((conversation) => conversation.kind === "dm" && conversation.userId === userId);
    if (existing) {
      openDm(existing.id);
      return;
    }
    const supabase = requireSupabase();
    const { data, error } = await supabase.rpc("create_dm", { other_user: userId });
    if (error) throw error;
    await load();
    openDm(data);
  }, [conversations, load, openDm]);

  const sendMessage = useCallback(async (dmId, text) => {
    const supabase = requireSupabase();
    const id = crypto.randomUUID();
    const message = { id, authorId: currentUser.id, text, createdAt: Date.now() };
    setMessages((all) => ({ ...all, [dmId]: [...(all[dmId] ?? []), message] }));
    const { error } = await supabase.from("messages").insert({
      id,
      conversation_id: dmId,
      author_id: currentUser.id,
      text,
    });
    if (error) throw error;
  }, []);

  const acceptRequest = useCallback(async (userId) => {
    const supabase = requireSupabase();
    const { error } = await supabase
      .from("friendships")
      .update({ status: "friend" })
      .eq("requester_id", userId)
      .eq("addressee_id", currentUser.id);
    if (error) throw error;
    await load();
  }, [load]);

  const removeRelation = useCallback(async (userId) => {
    const supabase = requireSupabase();
    const { error } = await supabase
      .from("friendships")
      .delete()
      .or(`and(requester_id.eq.${currentUser.id},addressee_id.eq.${userId}),and(requester_id.eq.${userId},addressee_id.eq.${currentUser.id})`);
    if (error) throw error;
    await load();
  }, [load]);

  const sendRequest = useCallback(async (username) => {
    const name = username.trim().replace(/^@/, "");
    if (!name) return "Hãy nhập tên người dùng.";

    const supabase = requireSupabase();
    const { data: match, error: profileError } = await supabase
      .from("profiles")
      .select("id,name")
      .ilike("name", name)
      .neq("id", currentUser.id)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!match) return `Không tìm thấy người dùng "${name}".`;

    const known = friends.find((friend) => friend.userId === match.id);
    if (known?.relation === "friend") return `${match.name} đã là bạn bè của bạn.`;
    if (known?.relation === "pending") return `Đã có lời mời với ${match.name}.`;

    const { error } = await supabase.from("friendships").insert({
      requester_id: currentUser.id,
      addressee_id: match.id,
      status: "pending",
    });
    if (error) throw error;
    await load();
    return null;
  }, [friends, load]);

  const sendRequestToUser = useCallback(async (userId) => {
    const known = friends.find((friend) => friend.userId === userId);
    if (known?.relation === "friend") return;
    if (known?.relation === "pending") return;

    const supabase = requireSupabase();
    const { error } = await supabase.from("friendships").insert({
      requester_id: currentUser.id,
      addressee_id: userId,
      status: "pending",
    });
    if (error) throw error;
    await load();
  }, [friends, load]);

  const blockRelation = useCallback(async (userId) => {
    const supabase = requireSupabase();
    const { error } = await supabase.from("friendships").upsert({
      requester_id: currentUser.id,
      addressee_id: userId,
      status: "blocked",
    }, { onConflict: "requester_id,addressee_id" });
    if (error) throw error;
    await load();
  }, [load]);

  const saveNote = useCallback(async (userId, note) => {
    const supabase = requireSupabase();
    const { error } = await supabase
      .from("profile_notes")
      .upsert({
        owner_id: currentUser.id,
        target_id: userId,
        note: note.trim(),
        updated_at: new Date().toISOString(),
      });
    if (error) throw error;
    setNotes((all) => ({ ...all, [userId]: note.trim() }));
  }, []);

  const getMutualFriends = useCallback(async (userId) => {
    const supabase = requireSupabase();
    const { data, error } = await supabase.rpc("get_mutual_friends", { target: userId });
    if (error) throw error;
    return data.map((profile) => ({
      id: profile.id,
      name: profile.name,
      initial: profile.initial,
      avatarUrl: profile.avatar_url,
    }));
  }, []);

  const reportUser = useCallback(async (userId) => {
    const supabase = requireSupabase();
    const { error } = await supabase.from("profile_reports").insert({
      reporter_id: currentUser.id,
      reported_id: userId,
      reason: "Báo cáo từ cửa sổ hồ sơ",
    });
    if (error) throw error;
  }, []);

  const pendingIncoming = useMemo(
    () => friends.filter((friend) => friend.relation === "pending" && friend.direction === "incoming").length,
    [friends],
  );

  return {
    people,
    friends,
    conversations,
    messages,
    activeDmId,
    notes,
    pendingIncoming,
    openFriends,
    openDm,
    setUnreadFlag,
    openDmWithUser,
    sendMessage,
    acceptRequest,
    removeRelation,
    sendRequest,
    sendRequestToUser,
    blockRelation,
    reportUser,
    saveNote,
    getMutualFriends,
  };
}
