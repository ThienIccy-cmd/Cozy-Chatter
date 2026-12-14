import { useEffect, useState } from "react";

const KEY = "glass-alpha";
const DEFAULT = 0.55;

function load() {
  try {
    const value = parseFloat(localStorage.getItem(KEY));
    if (value >= 0.2 && value <= 0.95) return value;
  } catch {
    /* storage unavailable */
  }
  return DEFAULT;
}

// Keeps --glass-alpha on <html> in sync with a persisted value
export default function useGlassOpacity() {
  const [alpha, setAlpha] = useState(load);

  useEffect(() => {
    document.documentElement.style.setProperty("--glass-alpha", String(alpha));
    try {
      localStorage.setItem(KEY, String(alpha));
    } catch {
      /* ignore */
    }
  }, [alpha]);

  return [alpha, setAlpha];
}
