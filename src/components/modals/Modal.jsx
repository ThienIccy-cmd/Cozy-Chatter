import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import "../../overlays/overlays.css";
import "./modal.css";

const FOCUSABLE =
  'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

// Glass dialog shell: portal, scrim, Escape, focus trap and focus restore.
// Put data-autofocus on the element that should receive focus first.
export default function Modal({
  title,
  label,
  width = 400,
  placement = "center",
  role = "dialog",
  showClose = true,
  className = "",
  onClose,
  children,
}) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose; // keep the effect below from re-running (and stealing focus) on every render

  useEffect(() => {
    const previous = document.activeElement;
    const dialog = dialogRef.current;
    (dialog.querySelector("[data-autofocus]") ?? dialog.querySelector(FOCUSABLE) ?? dialog).focus();

    const handleKey = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;

      const nodes = [...dialog.querySelectorAll(FOCUSABLE)];
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
      previous?.focus?.();
    };
  }, []);

  return createPortal(
    <div
      className="modal-scrim"
      data-placement={placement}
      onMouseDown={(event) => event.target === event.currentTarget && onCloseRef.current()}
    >
      <div
        className={`modal glass-card ${className}`}
        ref={dialogRef}
        role={role}
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : label}
        tabIndex={-1}
        style={{ width }}
      >
        {title && (
          <header className="modal__header">
            <h2 className="modal__title" id={titleId}>
              {title}
            </h2>
            {showClose && (
              <button className="modal__close" type="button" aria-label="Đóng" onClick={onClose}>
                <X size={20} strokeWidth={1.6} />
              </button>
            )}
          </header>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}
