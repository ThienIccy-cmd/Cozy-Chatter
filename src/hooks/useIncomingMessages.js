import { useEffect, useRef } from "react";
import { currentUser } from "../data/session";
import { supabase } from "../lib/supabase";
import { playNotificationSound } from "../utils/sound";

// Watches messages from other people: chimes, and reports the ones you have not seen.
// Row level security already limits realtime rows to chats you belong to.
export function useIncomingMessages(options) {
  const latest = useRef(options);
  latest.current = options;
  const lastPlayed = useRef(0);

  useEffect(() => {
    if (!supabase) return undefined;
    const channel = supabase
      .channel("incoming-messages")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, ({ new: row }) => {
        const { soundEnabled, viewingKey, viewingDmId, channels, notifyFor, onChannel, onDm, onAlert } = latest.current;
        if (row.author_id === currentUser.id) return;

        let viewing;
        let alert = true;
        let channelName;
        if (row.channel_id) {
          const serverId = Object.keys(channels).find((id) => channels[id]?.some((item) => item.id === row.channel_id));
          if (!serverId) return;
          const key = `${serverId}/${row.channel_id}`;
          const level = notifyFor(key, serverId);
          if (level === "none") return;
          const mentioned = Boolean(row.text?.includes(`@${currentUser.name}`) || row.text?.includes("@everyone"));
          alert = level !== "mentions" || mentioned;
          channelName = channels[serverId].find((item) => item.id === row.channel_id).name;
          viewing = viewingKey === key;
          if (!viewing) {
            onChannel({ row, serverId, key, channelName, mentioned, alert });
          }
        } else {
          viewing = viewingDmId === row.conversation_id;
          if (!viewing) onDm(row.conversation_id);
        }

        if (alert && (!viewing || !document.hasFocus())) onAlert({ row, channelName });

        // Still chime for the open chat when the window is in the background
        if (!soundEnabled || !alert || (viewing && document.hasFocus())) return;
        // One chime for a burst of messages
        if (Date.now() - lastPlayed.current < 800) return;
        lastPlayed.current = Date.now();
        playNotificationSound();
      })
      .subscribe();
    return () => void supabase.removeChannel(channel);
  }, [currentUser.id]);
}
