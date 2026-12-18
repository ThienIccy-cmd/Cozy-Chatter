import { useCallback, useEffect, useRef, useState } from "react";

export const RECONNECT_FAIL_MS = 8000; // keep trying this long before giving up
export const RETRY_MS = 2000; // how long a manual "Thử lại" tries

// "online" | "reconnecting" | "failed"
// Follows the browser's online/offline events. There is no server connection yet,
// so this is the closest real signal available. In dev, Ctrl+Shift+O fakes an outage.
export function useConnection() {
  const [browserOffline, setBrowserOffline] = useState(
    () => typeof navigator !== "undefined" && navigator.onLine === false,
  );
  const [simulated, setSimulated] = useState(false);
  const offline = browserOffline || simulated;
  const [state, setState] = useState(offline ? "reconnecting" : "online");
  const timer = useRef(null);

  useEffect(() => {
    const goOffline = () => setBrowserOffline(true);
    const goOnline = () => setBrowserOffline(false);
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, []);

  useEffect(() => {
    clearTimeout(timer.current);
    if (!offline) {
      setState("online");
      return undefined;
    }
    setState("reconnecting");
    timer.current = setTimeout(() => setState("failed"), RECONNECT_FAIL_MS);
    return () => clearTimeout(timer.current);
  }, [offline]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const retry = useCallback(() => {
    clearTimeout(timer.current);
    if (!offline) {
      setState("online");
      return;
    }
    setState("reconnecting");
    timer.current = setTimeout(() => setState("failed"), RETRY_MS);
  }, [offline]);

  const toggleSimulated = useCallback(() => setSimulated((value) => !value), []);

  return { state, online: !offline, retry, toggleSimulated };
}
