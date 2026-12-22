import { usePreferences } from "./usePreferences";

// Kept for the title bar: [theme, toggle]. The state itself lives in usePreferences.
export default function useTheme() {
  const [prefs, setPrefs] = usePreferences();
  const toggle = () => setPrefs({ theme: prefs.theme === "dark" ? "light" : "dark" });
  return [prefs.theme, toggle];
}
