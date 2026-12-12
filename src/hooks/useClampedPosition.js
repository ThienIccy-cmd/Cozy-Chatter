import { useLayoutEffect, useState } from "react";

// Measures the element and keeps it inside the window. Pass `version`
// when its size can change (for example when the menu switches view).
export function useClampedPosition(ref, x, y, version = 0, margin = 8) {
  const [position, setPosition] = useState({ left: x, top: y });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    setPosition({
      left: Math.max(margin, Math.min(x, window.innerWidth - el.offsetWidth - margin)),
      top: Math.max(margin, Math.min(y, window.innerHeight - el.offsetHeight - margin)),
    });
  }, [ref, x, y, version, margin]);

  return position;
}