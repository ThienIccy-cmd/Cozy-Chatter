import { useEffect, useState } from "react";

const KEY = "app-theme";
const DEFAULT = "light";

function load() {
  try {
    const value = localStorage.getItem(KEY);
    if (value === "light" || value === "dark") return value;
  } catch {
    /* storage unavailable */
  }
  return DEFAULT;
}

export default function useTheme() {
  const [theme, setTheme] = useState(load);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const toggle = () => setTheme((current) => (current === "dark" ? "light" : "dark"));

  return [theme, toggle];
}
