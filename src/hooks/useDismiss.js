import { useEffect } from "react";

export function useDismiss(ref, active, onClose, ignoreSelector) {
  useEffect(() => {
    if (!active) return;

    const handleClick = (event) => {
      if (ref.current?.contains(event.target)) return;
      if (ignoreSelector && event.target.closest?.(ignoreSelector)) return;
      onClose();
    };
    const handleKey = (event) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [active, ref, onClose, ignoreSelector]);
}