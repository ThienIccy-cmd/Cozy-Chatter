import { useEffect, useSyncExternalStore } from "react";
import { requireSupabase } from "../lib/supabase";

export const DEFAULT_PREFS = {
  theme: "light", // "light" | "dark"
  saver: false, // resource saver: no blur, solid backgrounds
  reduceMotion: false,
  fontSize: 14, // chat text size in px: 12 | 14 | 18
  uiScale: 100,
  compact: false, // tighter message spacing
  notifyDesktop: true, // show the new-message card (and an OS notification when the window is hidden)
  notifySound: true,
  language: "vi",
  micSensitivity: 60, // 0-100, used by the voice settings page
  micDevice: "",
  outputDevice: "",
  notifyMap: {},
  glassOpacity: 0.55,
};

export const UI_SCALE_OPTIONS = [80, 90, 100, 110, 120];
export const UI_SCALE_MIN = UI_SCALE_OPTIONS[0];
export const UI_SCALE_MAX = UI_SCALE_OPTIONS.at(-1);
export const UI_SCALE_STEP = 10;

const query = (text) => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(text) : null);

// The saver also switches itself on when the OS asks for less transparency
// or the webview cannot draw blur at all.
export function autoSaver() {
  const reduced = query("(prefers-reduced-transparency: reduce)")?.matches ?? false;
  const noBlur =
    typeof CSS !== "undefined" && CSS.supports ? !CSS.supports("backdrop-filter", "blur(1px)") && !CSS.supports("-webkit-backdrop-filter", "blur(1px)") : false;
  return reduced || noBlur;
}

export function autoReduceMotion() {
  return query("(prefers-reduced-motion: reduce)")?.matches ?? false;
}

function apply(prefs) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = prefs.theme;
  root.dataset.saver = prefs.saver || autoSaver() ? "on" : "off";
  root.dataset.motion = prefs.reduceMotion || autoReduceMotion() ? "reduce" : "full";
  root.dataset.density = prefs.compact ? "compact" : "comfortable";
  root.style.setProperty("--chat-font-size", `${prefs.fontSize}px`);
  const scale = prefs.uiScale / 100;
  root.style.zoom = `${scale}`;
  root.style.setProperty("--ui-app-height", `${100 / scale}vh`);
}

let state = DEFAULT_PREFS;
const listeners = new Set();
apply(state);

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export async function setPreferences(patch) {
  state = { ...state, ...patch };
  apply(state);
  listeners.forEach((listener) => listener());

  const supabase = requireSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;
  const dbPatch = {
    theme: patch.theme,
    saver: patch.saver,
    reduce_motion: patch.reduceMotion,
    font_size: patch.fontSize,
    ui_scale: patch.uiScale,
    compact: patch.compact,
    notify_desktop: patch.notifyDesktop,
    notify_sound: patch.notifySound,
    language: patch.language,
    mic_sensitivity: patch.micSensitivity,
    mic_device: patch.micDevice,
    output_device: patch.outputDevice,
    notify_map: patch.notifyMap,
    glass_opacity: patch.glassOpacity,
  };
  Object.keys(dbPatch).forEach((key) => dbPatch[key] === undefined && delete dbPatch[key]);
  const { error } = await supabase.from("preferences").update(dbPatch).eq("user_id", auth.user.id);
  if (error) throw error;
}

// One shared store, so the title bar toggle and the settings page always agree
export function usePreferences() {
  useEffect(() => {
    let active = true;
    const load = async () => {
      const supabase = requireSupabase();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const { data, error } = await supabase.from("preferences").select("*").eq("user_id", auth.user.id).single();
      if (error) throw error;
      if (!active) return;
      state = {
        theme: data.theme,
        saver: data.saver,
        reduceMotion: data.reduce_motion,
        fontSize: data.font_size,
        uiScale: data.ui_scale ?? DEFAULT_PREFS.uiScale,
        compact: data.compact,
        notifyDesktop: data.notify_desktop,
        notifySound: data.notify_sound,
        language: data.language,
        micSensitivity: data.mic_sensitivity,
        micDevice: data.mic_device ?? DEFAULT_PREFS.micDevice,
        outputDevice: data.output_device ?? DEFAULT_PREFS.outputDevice,
        notifyMap: data.notify_map ?? {},
        glassOpacity: Number(data.glass_opacity),
      };
      apply(state);
      listeners.forEach((listener) => listener());
    };
    load().catch(console.error);
    return () => {
      active = false;
    };
  }, []);

  const prefs = useSyncExternalStore(subscribe, () => state);
  return [prefs, setPreferences];
}
