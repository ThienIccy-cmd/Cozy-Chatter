import { Headphones, HeadphoneOff, Mic, MicOff, Settings } from "lucide-react";
import Avatar from "./Avatar";
import Tooltip from "./Tooltip";
import "./UserPanel.css";

// You, at the bottom of a sidebar: name, status and quick mic / headphone / settings buttons
export default function UserPanel({ user, muted, deafened, onToggleMute, onToggleDeafen, onOpenSettings }) {
  const MicIcon = muted ? MicOff : Mic;
  const HeadphoneIcon = deafened ? HeadphoneOff : Headphones;

  return (
    <footer className="user-panel">
      <div className="user-panel__info">
        <Avatar user={user} size={32} dot={10} />
        <span className="user-panel__text">
          <span className="user-panel__name">{user.name}</span>
          <span className="user-panel__status">#{user.status}</span>
        </span>
      </div>

      <div className="user-panel__actions">
        <Tooltip label={muted ? "Bật micro (Ctrl+M)" : "Tắt micro (Ctrl+M)"}>
          <button type="button" aria-label={muted ? "Bật micro" : "Tắt micro"} aria-pressed={muted} onClick={onToggleMute}>
            <MicIcon size={14} strokeWidth={1.8} />
          </button>
        </Tooltip>
        <Tooltip label={deafened ? "Bật âm thanh" : "Tắt âm thanh"}>
          <button type="button" aria-label={deafened ? "Bật âm thanh" : "Tắt âm thanh"} aria-pressed={deafened} onClick={onToggleDeafen}>
            <HeadphoneIcon size={14} strokeWidth={1.8} />
          </button>
        </Tooltip>
        <Tooltip label="Cài đặt người dùng">
          <button type="button" aria-label="Cài đặt người dùng" onClick={onOpenSettings}>
            <Settings size={14} strokeWidth={1.8} />
          </button>
        </Tooltip>
      </div>
    </footer>
  );
}
