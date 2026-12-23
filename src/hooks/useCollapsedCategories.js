import { useCallback, useEffect, useState } from "react";
import { requireSupabase } from "../lib/supabase";

// Which channel categories ("text" / "voice") are folded, remembered per server.
export function useCollapsedCategories(serverId) {
  const [all, setAll] = useState({});

  useEffect(() => {
    let active = true;
    const load = async () => {
      const supabase = requireSupabase();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const { data, error } = await supabase
        .from("channel_categories")
        .select("category, collapsed")
        .eq("server_id", serverId)
        .eq("user_id", auth.user.id);
      if (error) throw error;
      if (!active) return;
      setAll(Object.fromEntries(data.map((item) => [item.category, item.collapsed])));
    };
    load().catch(console.error);
    return () => {
      active = false;
    };
  }, [serverId]);

  const toggle = useCallback(
    async (category) => {
      const next = !all[category];
      setAll((current) => ({ ...current, [category]: next }));
      const supabase = requireSupabase();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const { error } = await supabase.from("channel_categories").upsert({
        server_id: serverId,
        user_id: auth.user.id,
        category,
        collapsed: next,
      });
      if (error) throw error;
    },
    [all, serverId],
  );

  return [all, toggle];
}
