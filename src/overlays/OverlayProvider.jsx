import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Download, ExternalLink, Info, X } from "lucide-react";
import { useClampedPosition } from "../hooks/useClampedPosition";
import { useDismiss } from "../hooks/useDismiss";
import "./overlays.css";

const OverlayContext = createContext(null);

// toast(text, { tone: "success" | "info" })
// showContextMenu(event, items)  items: [{ label, icon, onSelect, danger } | { divider: true }]
// showLightbox({ url, name })
export function useOverlay() {
  const value = useContext(OverlayContext);
  if (!value) throw new Error("useOverlay must be used inside <OverlayProvider>");
  return value;
}

const TOAST_MS = 3200;
const MAX_TOASTS = 3;
let toastCounter = 0;

function ToastStack({ toasts, onDismiss }) {
  return createPortal(
    <div className="toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <div className="toast glass-card" key={toast.id} role="status">
          <span className="toast__icon">
            {toast.tone === "info" ? <Info size={12} strokeWidth={2} /> : <Check size={12} strokeWidth={2.2} />}
          </span>
          <span className="toast__text">{toast.text}</span>
          <button className="toast__close" type="button" aria-label="Đóng thông báo" onClick={() => onDismiss(toast.id)}>
            <X size={14} strokeWidth={1.8} />
          </button>
        </div>
      ))}
    </div>,
    document.body,
  );
}

function ContextMenuLayer({ menu, onClose }) {
  const ref = useRef(null);
  const position = useClampedPosition(ref, menu.x, menu.y);
  useDismiss(ref, true, onClose);

  useEffect(() => {
    ref.current?.querySelector("button")?.focus();
    // A menu that stays open while the window moves or scrolls ends up in the wrong place
    window.addEventListener("resize", onClose);
    window.addEventListener("blur", onClose);
    window.addEventListener("scroll", onClose, true);
    return () => {
      window.removeEventListener("resize", onClose);
      window.removeEventListener("blur", onClose);
      window.removeEventListener("scroll", onClose, true);
    };
  }, [onClose]);

  const handleKeyDown = (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const buttons = [...ref.current.querySelectorAll("button")];
    const index = buttons.indexOf(document.activeElement);
    const step = event.key === "ArrowDown" ? 1 : -1;
    buttons[(index + step + buttons.length) % buttons.length]?.focus();
  };

  return createPortal(
    <div className="menu glass-card" ref={ref} style={position} role="menu" onKeyDown={handleKeyDown}>
      {menu.items.map((item, index) =>
        item.divider ? (
          <div className="menu__divider" role="separator" key={`divider-${index}`} />
        ) : (
          <button
            className="menu__item"
            type="button"
            role={item.checked !== undefined ? "menuitemcheckbox" : "menuitem"}
            aria-checked={item.checked}
            key={item.label}
            data-danger={item.danger || undefined}
            onClick={() => {
              onClose();
              item.onSelect();
            }}
          >
            {item.icon && <item.icon size={14} strokeWidth={1.7} aria-hidden="true" />}
            <span>{item.label}</span>
            {item.checked && <Check size={14} strokeWidth={1.8} aria-hidden="true" />}
          </button>
        ),
      )}
    </div>,
    document.body,
  );
}

function Lightbox({ image, onClose }) {
  const [size, setSize] = useState(null);
  const closeRef = useRef(null);

  useEffect(() => {
    closeRef.current?.focus();
    const handleKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return createPortal(
    <div
      className="lightbox-scrim"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <figure className="lightbox glass-card" role="dialog" aria-modal="true" aria-label={`Xem ảnh ${image.name}`}>
        <div className="lightbox__stage">
          <img
            src={image.url}
            alt={image.name}
            onLoad={(event) =>
              setSize({ width: event.target.naturalWidth, height: event.target.naturalHeight })
            }
          />
        </div>

        <figcaption className="lightbox__bar">
          <div className="lightbox__info">
            <p className="lightbox__name">{image.name}</p>
            <p className="lightbox__meta">{size ? `${size.width} × ${size.height}` : "Đang tải…"}</p>
          </div>

          <div className="lightbox__actions">
            <a className="lightbox__button" href={image.url} download={image.name} aria-label="Tải xuống">
              <Download size={16} strokeWidth={1.7} />
            </a>
            <a
              className="lightbox__button"
              href={image.url}
              target="_blank"
              rel="noreferrer"
              aria-label="Mở trong tab mới"
            >
              <ExternalLink size={16} strokeWidth={1.7} />
            </a>
            <button className="lightbox__button" type="button" ref={closeRef} aria-label="Đóng" onClick={onClose}>
              <X size={16} strokeWidth={1.7} />
            </button>
          </div>
        </figcaption>
      </figure>
    </div>,
    document.body,
  );
}

export function OverlayProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [menu, setMenu] = useState(null);
  const [lightbox, setLightbox] = useState(null);

  const dismissToast = useCallback((id) => {
    setToasts((list) => list.filter((toast) => toast.id !== id));
  }, []);

  const toast = useCallback(
    (text, { tone = "success" } = {}) => {
      const id = ++toastCounter;
      setToasts((list) => [...list.slice(-(MAX_TOASTS - 1)), { id, text, tone }]);
      setTimeout(() => dismissToast(id), TOAST_MS);
    },
    [dismissToast],
  );

  const showContextMenu = useCallback((event, items) => {
    event.preventDefault();
    setMenu({ id: ++toastCounter, x: event.clientX, y: event.clientY, items });
  }, []);

  const closeMenu = useCallback(() => setMenu(null), []);
  const closeLightbox = useCallback(() => setLightbox(null), []);

  const value = useMemo(
    () => ({ toast, showContextMenu, showLightbox: setLightbox }),
    [toast, showContextMenu],
  );

  return (
    <OverlayContext.Provider value={value}>
      {children}
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
      {menu && <ContextMenuLayer key={menu.id} menu={menu} onClose={closeMenu} />}
      {lightbox && <Lightbox image={lightbox} onClose={closeLightbox} />}
    </OverlayContext.Provider>
  );
}
