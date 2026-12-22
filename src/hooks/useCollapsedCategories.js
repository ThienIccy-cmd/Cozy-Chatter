import { useCallback, useState } from "react";

const KEY = "cozy-collapsed";

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch {
    return {};
  }
}

// Which channel categories ("text" / "voice") are folded, remembered per server.
export function useCollapsedCategories(serverId) {
  const [all, setAll] = useState(load);

  const toggle = useCallback(
    (category) => {
      setAll((current) => {
        const next = { ...current, [serverId]: { ...current[serverId], [category]: !current[serverId]?.[category] } };
        try {
          localStorage.setItem(KEY, JSON.stringify(next));
        } catch {
          /* storage unavailable: it still works for this session */
        }
        return next;
      });
    },
    [serverId],
  );

  return [all[serverId] ?? {}, toggle];
}
