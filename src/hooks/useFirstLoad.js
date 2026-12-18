import { useEffect, useState } from "react";

// True for `ms` the first time `key` is seen, so a screen can show a skeleton
// while data "loads". Revisiting the same key is instant.
// Pretend loading for now: replace with the real fetch state once there is an API.
export function useFirstLoad(key, ms = 500) {
  const [loaded, setLoaded] = useState(() => new Set());
  const isLoaded = loaded.has(key);

  useEffect(() => {
    if (isLoaded) return undefined;
    const timer = setTimeout(() => setLoaded((set) => new Set(set).add(key)), ms);
    return () => clearTimeout(timer);
  }, [key, isLoaded, ms]);

  return !isLoaded;
}
