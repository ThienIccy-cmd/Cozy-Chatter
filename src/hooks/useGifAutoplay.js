import { useSyncExternalStore } from "react";

const KEY = "gif-autoplay";
const EVENT = "gif-autoplay-change";

const read = () => {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
};

const subscribe = (notify) => {
  window.addEventListener(EVENT, notify);
  return () => window.removeEventListener(EVENT, notify);
};

const write = (on) => {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* storage unavailable */
  }
  window.dispatchEvent(new Event(EVENT));
};

export const useGifAutoplay = () => [useSyncExternalStore(subscribe, read), write];
