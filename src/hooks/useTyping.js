import { useCallback, useEffect, useRef, useState } from "react";
import { currentUser } from "../data/session";
import { supabase } from "../lib/supabase";

const RESEND_MS = 2000; // at most one "typing" signal in this window
const EXPIRE_MS = 4000; // forget someone whose signals stopped

export function useTyping(roomId) {
  const [typingIds, setTypingIds] = useState([]);
  const channelRef = useRef(null);
  const lastSent = useRef(0);

  useEffect(() => {
    if (!supabase || !roomId) return undefined;
    const timers = new Map();
    const forget = (id) => {
      clearTimeout(timers.get(id));
      timers.delete(id);
      setTypingIds([...timers.keys()]);
    };
    const channel = supabase
      .channel(`typing-${roomId.replace("/", "-")}`)
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        if (payload.id === currentUser.id) return;
        if (!payload.typing) return forget(payload.id);
        clearTimeout(timers.get(payload.id));
        timers.set(payload.id, setTimeout(() => forget(payload.id), EXPIRE_MS));
        setTypingIds([...timers.keys()]);
      })
      .subscribe();
    channelRef.current = channel;
    lastSent.current = 0;

    return () => {
      timers.forEach(clearTimeout);
      channelRef.current = null;
      setTypingIds([]);
      void supabase.removeChannel(channel);
    };
  }, [roomId]);

  // Call with true on each keystroke, false once the message is sent or cleared
  const sendTyping = useCallback((typing) => {
    const channel = channelRef.current;
    if (channel?.state !== "joined") return;
    const now = Date.now();
    if (typing && now - lastSent.current < RESEND_MS) return;
    lastSent.current = typing ? now : 0;
    void channel.send({ type: "broadcast", event: "typing", payload: { id: currentUser.id, typing } });
  }, []);

  return { typingIds, sendTyping };
}
