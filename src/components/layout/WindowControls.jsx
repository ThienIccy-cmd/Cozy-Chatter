import { getCurrentWindow } from "@tauri-apps/api/window";
import { Minus, Square, X } from "lucide-react";

// In the browser (npm run dev) there is no native window, so the buttons do nothing
const appWindow = "__TAURI_INTERNALS__" in window ? getCurrentWindow() : null;

export default function WindowControls() {
  return (
    <>
      <button className="title-bar__button" aria-label="Thu nhỏ" onClick={() => appWindow?.minimize()}>
        <Minus size={16} strokeWidth={1.5} />
      </button>
      <button className="title-bar__button" aria-label="Phóng to" onClick={() => appWindow?.toggleMaximize()}>
        <Square size={12} strokeWidth={1.5} />
      </button>
      <button
        className="title-bar__button title-bar__button--close"
        aria-label="Đóng"
        onClick={() => appWindow?.close()}
      >
        <X size={16} strokeWidth={1.5} />
      </button>
    </>
  );
}
