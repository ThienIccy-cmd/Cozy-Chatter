import { useEffect, useRef } from "react";
import { supabase } from "../lib/supabase";

const EVENT = "profile-updated";

// Call after saving your own profile, so every list on screen reloads at once
export const announceProfileChange = () => window.dispatchEvent(new Event(EVENT));

// Reload when you, or (through realtime) anyone else, changes a profile
export function useProfileSync(reload) {
  const latest = useRef(reload);
  latest.current = reload;

  useEffect(() => {
    let timer;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => latest.current().catch(console.error), 300);
    };
    window.addEventListener(EVENT, schedule);
    // Each user of this hook needs its own channel name
    const channel = supabase
      ?.channel(`profiles-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles" }, schedule)
      .subscribe();
    return () => {
      clearTimeout(timer);
      window.removeEventListener(EVENT, schedule);
      if (channel) void supabase.removeChannel(channel);
    };
  }, []);
}
