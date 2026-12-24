import { useRef } from "react";
import { createPortal } from "react-dom";
import { useClampedPosition } from "../../hooks/useClampedPosition";
import { useDismiss } from "../../hooks/useDismiss";
import { MAX_USER_VOLUME } from "../../data/voice";
import "./voice.css";

// Per-user volume and local mute, opened with a right click on a participant tile
export default function UserVolumePopover({
  user,
  x,
  y,
  volume,
  localMuted,
  onVolume,
  onToggleMute,
  onClose,
  title = "Âm lượng người dùng",
  muteLabel = "Tắt tiếng cục bộ",
}) {
  const ref = useRef(null);
  const position = useClampedPosition(ref, x, y);
  useDismiss(ref, true, onClose);

  return createPortal(
    <div
      className="volume-pop"
      ref={ref}
      style={position}
      role="dialog"
      aria-label={`Âm lượng của ${user.name}`}
      onKeyDown={(event) => event.key === "Escape" && onClose()}
    >
      <div className="volume-pop__row">
        <label className="volume-pop__label" htmlFor="user-volume">{title}</label>
        <output className="volume-pop__value" htmlFor="user-volume">{volume}%</output>
      </div>

      <input
        id="user-volume"
        className="volume-pop__slider"
        type="range"
        min="0"
        max={MAX_USER_VOLUME}
        step="5"
        value={volume}
        style={{ "--pct": `${(volume / MAX_USER_VOLUME) * 100}%` }}
        autoFocus
        onChange={(event) => onVolume(Number(event.target.value))}
      />

      <hr className="volume-pop__rule" />

      <label className="volume-pop__check">
        <span>{muteLabel}</span>
        <input type="checkbox" checked={localMuted} onChange={onToggleMute} />
      </label>
    </div>,
    document.body,
  );
}
