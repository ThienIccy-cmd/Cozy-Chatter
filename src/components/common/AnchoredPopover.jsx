import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDismiss } from "../../hooks/useDismiss";
import "./AnchoredPopover.css";

// A small panel that hangs under `anchorRef`, right-aligned with it, and stays inside the window.
// Clicking the anchor itself does not count as "outside" (the anchor toggles it), so mark anchors with data-popover-anchor.
export default function AnchoredPopover({ anchorRef, onClose, width = 340, label, children }) {
  const ref = useRef(null);
  const [style, setStyle] = useState({ visibility: "hidden" });

  useLayoutEffect(() => {
    const rect = anchorRef.current.getBoundingClientRect();
    const usable = Math.min(width, window.innerWidth - 16);
    const right = Math.min(Math.max(8, window.innerWidth - rect.right), window.innerWidth - usable - 8);
    setStyle({ top: rect.bottom + 8, right, width: usable });
  }, [anchorRef, width]);

  useDismiss(ref, true, onClose, "[data-popover-anchor]");

  return createPortal(
    <div className="apop" ref={ref} style={style} role="dialog" aria-label={label}>
      {children}
    </div>,
    document.body,
  );
}
