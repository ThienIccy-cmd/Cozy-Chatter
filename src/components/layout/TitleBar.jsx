import { useEffect, useRef } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  ChevronLeft,
  ChevronRight,
  Minus,
  Search,
  Square,
  X,
} from "lucide-react";
import "./TitleBar.css";

// In the browser (npm run dev) there is no native window, so the buttons do nothing
const appWindow = "__TAURI_INTERNALS__" in window ? getCurrentWindow() : null;

export default function TitleBar() {
  const searchRef = useRef(null);

  // Ctrl+K (or Cmd+K) jumps to the search field
  useEffect(() => {
    const handleKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  return (
    <header className="title-bar" data-tauri-drag-region>
      <div className="title-bar__left" data-tauri-drag-region>
        <div className="title-bar__nav">
          <button className="round-button" aria-label="Quay lại" disabled>
            <ChevronLeft size={18} strokeWidth={1.8} />
          </button>
          <button className="round-button" aria-label="Tiến tới" disabled>
            <ChevronRight size={18} strokeWidth={1.8} />
          </button>
        </div>
      </div>

      <div className="title-bar__center">
        <label className="search">
          <Search size={18} strokeWidth={1.8} />
          <input
            ref={searchRef}
            className="search__input"
            type="text"
            placeholder="Tìm server, kênh, tin nhắn"
          />
          <kbd className="search__hint">Ctrl K</kbd>
        </label>
      </div>

      <div className="title-bar__controls" data-tauri-drag-region>
        <button
          className="title-bar__button"
          aria-label="Thu nhỏ"
          onClick={() => appWindow?.minimize()}
        >
          <Minus size={16} strokeWidth={1.5} />
        </button>
        <button
          className="title-bar__button"
          aria-label="Phóng to"
          onClick={() => appWindow?.toggleMaximize()}
        >
          <Square size={12} strokeWidth={1.5} />
        </button>
        <button
          className="title-bar__button title-bar__button--close"
          aria-label="Đóng"
          onClick={() => appWindow?.close()}
        >
          <X size={16} strokeWidth={1.5} />
        </button>
      </div>
    </header>
  );
}