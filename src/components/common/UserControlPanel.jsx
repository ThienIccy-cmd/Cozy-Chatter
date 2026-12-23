import { Headphones, HeadphoneOff, Mic, MicOff, Settings } from "lucide-react";
import { currentUser } from "../../data/session";
import Avatar from "./Avatar";
import Tooltip from "./Tooltip";
import "./UserControlPanel.css";

export default function UserControlPanel({
  muted,
  deafened,
  onToggleMute,
  onToggleDeafen,
  onSettings,
}) {
  const MicIcon = muted ? MicOff : Mic;
  const HeadphoneIcon = deafened ? HeadphoneOff : Headphones;

  return (
    <footer className="user-control-panel">
      <div className="user-control-panel__info">
        <Avatar user={currentUser} size={32} dot={10} />
        <span className="user-control-panel__text">
          <span className="user-control-panel__name">{currentUser.name}</span>
          <span className="user-control-panel__status">#{currentUser.status}</span>
        </span>
      </div>

      <div className="user-control-panel__actions">
        <Tooltip label={muted ? "Bật micro (Ctrl+M)" : "Tắt micro (Ctrl+M)"}>
          <button
            type="button"
            aria-label={muted ? "Bật micro" : "Tắt micro"}
            aria-pressed={muted}
            onClick={onToggleMute}
          >
            <MicIcon size={14} strokeWidth={1.8} />
          </button>
        </Tooltip>
        <Tooltip label={deafened ? "Bật âm thanh" : "Tắt âm thanh"}>
          <button
            type="button"
            aria-label={deafened ? "Bật âm thanh" : "Tắt âm thanh"}
            aria-pressed={deafened}
            onClick={onToggleDeafen}
          >
            <HeadphoneIcon size={14} strokeWidth={1.8} />
          </button>
        </Tooltip>
        <Tooltip label="Cài đặt người dùng">
          <button type="button" aria-label="Cài đặt người dùng" onClick={onSettings}>
            <Settings size={14} strokeWidth={1.8} />
          </button>
        </Tooltip>
      </div>
    </footer>
  );
}
