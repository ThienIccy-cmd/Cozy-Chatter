import { useEffect } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";

const APP_NAME = "Cozy Chatter";
const inTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

// Draws the Windows taskbar overlay: a light dot for unread, a red pill with the count for mentions
async function overlayPng(mentions) {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext("2d");

  if (mentions > 0) {
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(16, 16, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "600 18px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(mentions > 9 ? "9+" : String(mentions), 16, 17);
  } else {
    ctx.fillStyle = "#e5e7eb";
    ctx.beginPath();
    ctx.arc(16, 16, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  return new Uint8Array(await blob.arrayBuffer());
}

// Shows unread state on the window title (everywhere) and on the taskbar / dock icon (Tauri only).
//   mentions > 0  -> red number      unread > 0 -> light dot      otherwise -> cleared
// Each native call is attempted on its own because every platform supports a different subset.
export function useAppBadge({ mentions, unread }) {
  useEffect(() => {
    document.title = mentions > 0 ? `(${mentions}) ${APP_NAME}` : unread > 0 ? `• ${APP_NAME}` : APP_NAME;
    if (!inTauri) return;

    (async () => {
      const win = getCurrentWindow();
      const attempt = async (call) => {
        try {
          await call();
        } catch {
          /* not supported on this platform */
        }
      };

      await attempt(() => win.setBadgeCount(mentions > 0 ? mentions : undefined)); // macOS, Linux
      await attempt(() => win.setBadgeLabel(mentions === 0 && unread > 0 ? "•" : undefined)); // macOS
      await attempt(async () =>
        win.setOverlayIcon(mentions > 0 || unread > 0 ? await overlayPng(mentions) : undefined),
      ); // Windows
    })();
  }, [mentions, unread]);
}
