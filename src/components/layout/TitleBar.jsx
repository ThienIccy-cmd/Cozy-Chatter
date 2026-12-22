import { useEffect } from "react";
import { ChevronLeft, ChevronRight, Menu, Moon, Search, Sun } from "lucide-react";
import useTheme from "../../hooks/useTheme";
import WindowControls from "./WindowControls";
import "./TitleBar.css";

export default function TitleBar({ onOpenSwitcher, onToggleMenu, menuOpen }) {
  const [theme, toggleTheme] = useTheme();
  const isDark = theme === "dark";

  // Ctrl+K (or Cmd+K) opens the quick switcher
  useEffect(() => {
    const handleKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenSwitcher();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onOpenSwitcher]);

  return (
    <header className="title-bar" data-tauri-drag-region>
      <div className="title-bar__left" data-tauri-drag-region>
        <div className="title-bar__nav">
          {onToggleMenu && (
            <button className="round-button" type="button" aria-label="Mở menu" aria-expanded={menuOpen} onClick={onToggleMenu}>
              <Menu size={16} />
            </button>
          )}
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
            className="search__input"
            type="text"
            readOnly
            placeholder="Tìm server, kênh, tin nhắn"
            onClick={onOpenSwitcher}
            onKeyDown={(event) => event.key === "Enter" && onOpenSwitcher()}
          />
          <kbd className="search__hint">Ctrl K</kbd>
        </label>
      </div>

      <div className="title-bar__controls" data-tauri-drag-region>
        <button
          type="button"
          className="title-bar__button theme-toggle"
          onClick={toggleTheme}
          aria-label={isDark ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
          title={isDark ? "Giao diện sáng" : "Giao diện tối"}
        >
          {isDark ? <Sun size={16} strokeWidth={1.8} /> : <Moon size={16} strokeWidth={1.8} />}
        </button>
        <WindowControls />
      </div>
    </header>
  );
}
