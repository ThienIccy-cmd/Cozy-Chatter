import { cloneElement, useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

const SHOW_DELAY = 350;

// Wraps a single focusable child. Shows on hover (after a short delay) and on keyboard focus.
export default function Tooltip({ label, children }) {
  const id = useId();
  const timer = useRef(null);
  const [anchor, setAnchor] = useState(null); // { x, y }

  const show = useCallback((event, delay) => {
    const rect = event.currentTarget.getBoundingClientRect();
    clearTimeout(timer.current);
    timer.current = setTimeout(
      () => setAnchor({ x: rect.left + rect.width / 2, y: rect.top - 6 }),
      delay,
    );
  }, []);

  const hide = useCallback(() => {
    clearTimeout(timer.current);
    setAnchor(null);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const child = cloneElement(children, {
    "aria-describedby": anchor ? id : undefined,
    onMouseEnter: (event) => {
      children.props.onMouseEnter?.(event);
      show(event, SHOW_DELAY);
    },
    onFocus: (event) => {
      children.props.onFocus?.(event);
      show(event, 0);
    },
    onMouseLeave: (event) => {
      children.props.onMouseLeave?.(event);
      hide();
    },
    onBlur: (event) => {
      children.props.onBlur?.(event);
      hide();
    },
    onClick: (event) => {
      children.props.onClick?.(event);
      hide();
    },
  });

  return (
    <>
      {child}
      {anchor &&
        createPortal(
          <div className="tooltip" id={id} role="tooltip" style={{ left: anchor.x, top: anchor.y }}>
            <div className="tooltip__bubble">{label}</div>
            <div className="tooltip__arrow" />
          </div>,
          document.body,
        )}
    </>
  );
}
