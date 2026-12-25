import { useEffect, useRef } from "react";
import { currentUser } from "../data/session";
import { supabase } from "../lib/supabase";
import { playNotificationSound } from "../utils/sound";

// Chime for messages from other people in places you are not looking at.
// Row level security already limits realtime rows to chats you belong to.
export function useMessageSound(options) {
  const latest = useRef(options);
  latest.current = options;
  const lastPlayed = useRef(0);

  useEffect(() => {
    if (!supabase) return undefined;
    const channel = supabase
      .channel("message-sound")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, ({ new: row }) => {
        const { enabled, viewingKey, viewingDmId, channels, notifyFor } = latest.current;
        if (!enabled || row.author_id === currentUser.id) return;

        let viewing;
        if (row.channel_id) {
          const serverId = Object.keys(channels).find((id) => channels[id]?.some((item) => item.id === row.channel_id));
          if (!serverId) return;
          const key = `${serverId}/${row.channel_id}`;
          const level = notifyFor(key, serverId);
          const mentioned = row.text?.includes(`@${currentUser.name}`) || row.text?.includes("@everyone");
          if (level === "none" || (level === "mentions" && !mentioned)) return;
          viewing = viewingKey === key;
        } else {
          viewing = viewingDmId === row.conversation_id;
        }
        // Still chime for the open chat when the window is in the background
        if (viewing && document.hasFocus()) return;

        // One chime for a burst of messages
        if (Date.now() - lastPlayed.current < 800) return;
        lastPlayed.current = Date.now();
        playNotificationSound();
      })
      .subscribe();
    return () => void supabase.removeChannel(channel);
  }, [currentUser.id]);
}
