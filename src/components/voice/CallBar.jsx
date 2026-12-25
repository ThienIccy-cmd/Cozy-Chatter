import { Mic, MicOff, MonitorUp, PhoneOff, Video, VideoOff, Volume2 } from "lucide-react";
import "./voice.css";

export default function CallBar({ voice, onOpen, onToggleMute, onToggleCamera, onShare, onLeave }) {
  const micOff = voice.selfMuted;
  return (
    <div className="callbar" role="toolbar" aria-label="Cuộc gọi đang diễn ra">
      <button type="button" onClick={onOpen} title="Mở lại cuộc gọi">
        <Volume2 size={15} />
        <span className="callbar__name">{voice.session.channelName}</span>
      </button>
      <button type="button" data-off={micOff || undefined} onClick={onToggleMute} aria-label={micOff ? "Bật micro" : "Tắt micro"} title="Micro (Ctrl+M)">
        {micOff ? <MicOff size={16} /> : <Mic size={16} />}
      </button>
      <button type="button" data-on={voice.cameraOn || undefined} onClick={onToggleCamera} aria-label={voice.cameraOn ? "Tắt camera" : "Bật camera"} title="Camera (Ctrl+Shift+E)">
        {voice.cameraOn ? <Video size={16} /> : <VideoOff size={16} />}
      </button>
      {voice.supportsScreenShare && (
        <button type="button" data-on={voice.sharing ? true : undefined} onClick={onShare} aria-label={voice.sharing ? "Dừng chia sẻ màn hình" : "Chia sẻ màn hình"} title="Chia sẻ màn hình">
          <MonitorUp size={16} />
        </button>
      )}
      <button type="button" data-danger onClick={onLeave} aria-label="Rời cuộc gọi" title="Rời cuộc gọi">
        <PhoneOff size={16} />
      </button>
    </div>
  );
}
