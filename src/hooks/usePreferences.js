import { useSyncExternalStore } from "react";

const KEY = "cozy-prefs";
const LEGACY_THEME_KEY = "app-theme";

export const DEFAULT_PREFS = {
  theme: "light", // "light" | "dark"
  saver: false, // resource saver: no blur, solid backgrounds
  reduceMotion: false,
  fontSize: 14, // chat text size in px: 12 | 14 | 18
  compact: false, // tighter message spacing
  notifyDesktop: true, // show the new-message card (and an OS notification when the window is hidden)
  notifySound: true,
  language: "vi",
  micSensitivity: 60, // 0-100, used by the voice settings page
};

function load() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY)) ?? {};
    const legacy = localStorage.getItem(LEGACY_THEME_KEY);
    if (!saved.theme && (legacy === "light" || legacy === "dark")) saved.theme = legacy;
  } catch {
    /* storage unavailable or corrupted: fall back to defaults */
  }
  return { ...DEFAULT_PREFS, ...saved };
}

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
}

let state = load();
const listeners = new Set();
apply(state);

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function setPreferences(patch) {
  state = { ...state, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    localStorage.setItem(LEGACY_THEME_KEY, state.theme);
  } catch {
    /* ignore */
  }
  apply(state);
  listeners.forEach((listener) => listener());
}

// One shared store, so the title bar toggle and the settings page always agree
export function usePreferences() {
  const prefs = useSyncExternalStore(subscribe, () => state);
  return [prefs, setPreferences];
}
