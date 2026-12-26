import { useEffect, useRef, useState } from "react";
import {
  Headphones,
  HeadphoneOff,
  LayoutGrid,
  Maximize2,
  Mic,
  MicOff,
  Monitor,
  MonitorUp,
  PictureInPicture2,
  MessageSquare,
  PhoneOff,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from "lucide-react";
import { findVoicePerson } from "../../data/voice";
import Avatar from "../common/Avatar";
import Tooltip from "../common/Tooltip";
import UserVolumePopover from "./UserVolumePopover";
import "./voice.css";
import WatchRoom from "./WatchRoom";

const columnsFor = (count) => (count <= 1 ? 1 : count <= 4 ? 2 : 3);

function Media({ stream, muted, volume = 1, outputDevice, className = "tile__media" }) {
  const mediaRef = useRef(null);

  useEffect(() => {
    const media = mediaRef.current;
    if (!media) return undefined;
    media.srcObject = stream;
    media.volume = muted ? 0 : Math.min(volume / 100, 1); // the element rejects values above 1
    if (media.setSinkId) {
      void media.setSinkId(outputDevice || "").catch((error) => {
        console.error("Không chọn được thiết bị đầu ra:", error);
      });
    }
    return () => {
      media.srcObject = null;
    };
  }, [stream, muted, outputDevice, volume]);

  return (
    <video
      ref={mediaRef}
      className={className}
      autoPlay
      muted={muted}
      playsInline
      aria-hidden="true"
    />
  );
}

function Tile({ tile, speaking, settings, screenSettings, cameraOn, deafened, stream, outputDevice, onOpenVolume, onOpenScreenVolume }) {
  const tileRef = useRef(null);
  const [fullscreen, setFullscreen] = useState(false);
  const { person, participant } = tile;
  const isScreen = tile.kind === "screen";
  const localMuted = settings?.muted;
  const screenMuted = screenSettings?.muted;
  const hasVideo = stream?.getVideoTracks().some((track) => track.enabled);
  const canFullscreen = typeof document !== "undefined" && document.fullscreenEnabled;

  useEffect(() => {
    if (!canFullscreen) return undefined;
    const syncFullscreen = () => setFullscreen(document.fullscreenElement === tileRef.current);
    syncFullscreen();
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, [canFullscreen]);

  const openAt = (event) => {
    if (participant?.self || isScreen) return;
    event.preventDefault();
    onOpenVolume(person, event.clientX, event.clientY);
  };

  // Keyboard users: the Menu key or Shift+F10 opens the same popover
  const openFromKeyboard = (event) => {
    if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
    if (participant?.self || isScreen) return;
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    onOpenVolume(person, rect.left + rect.width / 2, rect.top + rect.height / 2);
  };

  const togglePip = async () => {
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await tileRef.current?.querySelector("video")?.requestPictureInPicture();
    } catch (error) {
      console.error("Không mở được cửa sổ nổi:", error);
    }
  };

  const label = isScreen ? `${person.name} (Màn hình)` : person.name;
  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement === tileRef.current) {
        await document.exitFullscreen();
      } else if (tileRef.current) {
        await tileRef.current.requestFullscreen();
      }
    } catch (error) {
      console.error("Không phóng toàn màn hình được:", error);
    }
  };

  return (
    <div
      ref={tileRef}
      className="tile"
      data-speaking={speaking || undefined}
      data-kind={tile.kind}
      tabIndex={0}
      aria-label={label}
      onContextMenu={openAt}
      onDoubleClick={isScreen && canFullscreen ? toggleFullscreen : undefined}
      onKeyDown={openFromKeyboard}
    >
      {isScreen ? (
        <>
          {hasVideo ? (
            <Media
              stream={stream}
              muted={participant.self || deafened || screenMuted}
              volume={screenSettings?.volume ?? 100}
              outputDevice={participant.self ? "" : outputDevice}
            />
          ) : (
            <div className="tile__screen" aria-hidden="true">
              <Monitor size={24} strokeWidth={1.5} />
            </div>
          )}
          <span className="tile__tag">
            <span>{person.name}</span>
            <span className="tile__live">LIVE</span>
          </span>
          <div className="tile__actions">
            <button
              className="tile__action"
              type="button"
              aria-label="Điều chỉnh âm lượng stream"
              onClick={onOpenScreenVolume}
            >
              <Volume2 size={16} strokeWidth={1.8} />
            </button>
            {hasVideo && document.pictureInPictureEnabled && (
              <button className="tile__action" type="button" aria-label="Xem trong cửa sổ nổi" onClick={togglePip}>
                <PictureInPicture2 size={16} strokeWidth={1.8} />
              </button>
            )}
            {canFullscreen && (
              <button
                className="tile__action"
                type="button"
                aria-label={fullscreen ? "Thoát toàn màn hình" : "Phóng toàn màn hình"}
                onClick={toggleFullscreen}
              >
                <Maximize2 size={16} strokeWidth={1.8} />
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          {hasVideo ? (
            <Media
              stream={stream}
              muted={participant.self || deafened || localMuted}
              volume={settings?.volume ?? 100}
              outputDevice={participant.self ? "" : outputDevice}
            />
          ) : stream && !participant.self ? (
            <Media
              stream={stream}
              muted={deafened || localMuted}
              volume={settings?.volume ?? 100}
              outputDevice={outputDevice}
              className="tile__audio"
            />
          ) : (
            <Avatar user={person} size={64} status={false} />
          )}
          <span className="tile__tag">
            <span>{label}</span>
            {participant.muted ? (
              <MicOff className="tile__icon tile__icon--off" size={12} strokeWidth={2} aria-label="Đã tắt micro" />
            ) : (
              speaking && <Mic className="tile__icon tile__icon--live" size={12} strokeWidth={2} aria-label="Đang nói" />
            )}
            {participant.self && cameraOn && <Video className="tile__icon" size={12} strokeWidth={2} aria-label="Camera đang bật" />}
            {localMuted && <VolumeX className="tile__icon tile__icon--off" size={12} strokeWidth={2} aria-label="Đã tắt tiếng cục bộ" />}
          </span>
        </>
      )}
    </div>
  );
}

function ControlButton({ label, onClick, pressed, off, danger, children }) {
  return (
    <Tooltip label={label}>
      <button
        className="voice__btn"
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        data-off={off || undefined}
        data-danger={danger || undefined}
        onClick={onClick}
      >
        {children}
      </button>
    </Tooltip>
  );
}

export default function VoiceRoom({
  roomId,
  channelName,
  participants,
  speakingId,
  muted,
  deafened,
  cameraOn,
  sharing,
  userSettings,
  localStream,
  remoteStreams,
  remoteScreenStreams,
  screenSharingIds,
  screenStream,
  supportsScreenShare,
  outputDevice,
  error,
  onToggleMute,
  onToggleDeafen,
  onToggleCamera,
  onShare,
  quality,
  onQuality,
  onLeave,
  onChat,
  onUserVolume,
  onUserLocalMute,
}) {
  const [spotlight, setSpotlight] = useState(false);
  const [grid, setGrid] = useState(false);
  const [popover, setPopover] = useState(null); // { person, x, y }
  const [screenSettings, setScreenSettings] = useState({});

  const userTiles = participants.map((participant) => {
    const person = findVoicePerson(participant.id);
    return {
      key: participant.id,
      kind: "user",
      person,
      participant,
      stream: participant.self ? localStream : remoteStreams[participant.id],
    };
  });
  const screenTiles = screenSharingIds.map((id) => {
    const participant = participants.find((item) => item.id === id);
    return {
      key: `screen-${id}`,
      kind: "screen",
      person: findVoicePerson(id),
      participant,
      stream: participant?.self ? screenStream : remoteScreenStreams[id],
    };
  });
  const tiles = [...userTiles, ...screenTiles];
  const hasScreen = screenTiles.length > 0;
  const spotlightActive = hasScreen ? !grid : spotlight;

  // Spotlight layout: the screen share (or the current speaker) goes first and big
  const featured = tiles.find((tile) => tile.kind === "screen") ?? tiles.find((tile) => tile.participant.id === speakingId);
  const ordered = spotlightActive && featured ? [featured, ...tiles.filter((tile) => tile !== featured)] : tiles;
  const columns = spotlightActive ? Math.max(ordered.length - 1, 1) : columnsFor(ordered.length);

  const MicIcon = muted || deafened ? MicOff : Mic;
  const HeadphoneIcon = deafened ? HeadphoneOff : Headphones;
  const CameraIcon = cameraOn ? Video : VideoOff;

  return (
    <section className="chat voice" aria-label={`Phòng thoại ${channelName}`}>
      <header className="voice__header">
        <div className="voice__title">
          <Volume2 size={18} strokeWidth={1.7} aria-hidden="true" />
          <h1>{channelName}</h1>
          <span className="voice__count">{participants.length} người</span>
        </div>

        <div className="voice__tools">
          <Tooltip label={
            hasScreen
              ? grid ? "Xem màn hình lớn" : "Xem dạng lưới"
              : spotlight ? "Xem dạng lưới" : "Tập trung người đang nói"
          }>
            <button
              className="voice__tool"
              type="button"
              aria-label={
                hasScreen
                  ? grid ? "Xem màn hình lớn" : "Xem dạng lưới"
                  : spotlight ? "Xem dạng lưới" : "Tập trung người đang nói"
              }
              aria-pressed={spotlightActive}
              onClick={() => hasScreen ? setGrid((value) => !value) : setSpotlight((value) => !value)}
            >
              <LayoutGrid size={14} strokeWidth={1.8} />
            </button>
          </Tooltip>
          <Tooltip label="Chat của kênh thoại">
            <button className="voice__tool" type="button" aria-label="Chat của kênh thoại" onClick={onChat}>
              <MessageSquare size={14} strokeWidth={1.8} />
            </button>
          </Tooltip>
        </div>
      </header>

      <WatchRoom key={roomId} roomId={roomId} />

      <div
        className="voice__stage"
        data-layout={spotlightActive ? "spotlight" : "grid"}
        style={{ "--cols": columns, "--rows": Math.ceil(ordered.length / columns) }}
      >
        {ordered.map((tile) => (
          <Tile
            key={tile.key}
            tile={tile}
            speaking={tile.kind === "user" && tile.participant.id === speakingId && !tile.participant.muted}
            settings={userSettings[tile.participant.id]}
            screenSettings={screenSettings[tile.participant.id]}
            cameraOn={cameraOn}
            deafened={deafened}
            stream={tile.stream}
            outputDevice={outputDevice}
            onOpenVolume={(person, x, y) => setPopover({ person, x, y })}
            onOpenScreenVolume={(event) => setPopover({
              person: tile.person,
              x: event.clientX,
              y: event.clientY,
              screen: true,
            })}
          />
        ))}
      </div>

      {error && <div className="voice__error" role="status">{error}</div>}

      <div className="voice__controls">
        <div className="voice__bar" role="toolbar" aria-label="Điều khiển cuộc gọi">
          <ControlButton label={muted ? "Bật micro (Ctrl+M)" : "Tắt micro (Ctrl+M)"} off={muted || deafened} onClick={onToggleMute}>
            <MicIcon size={18} strokeWidth={1.8} />
          </ControlButton>
          <ControlButton label={deafened ? "Bật âm thanh" : "Tắt âm thanh"} off={deafened} onClick={onToggleDeafen}>
            <HeadphoneIcon size={18} strokeWidth={1.8} />
          </ControlButton>
          <ControlButton label={cameraOn ? "Tắt camera (Ctrl+Shift+E)" : "Bật camera (Ctrl+Shift+E)"} pressed={cameraOn} onClick={onToggleCamera}>
            <CameraIcon size={18} strokeWidth={1.8} />
          </ControlButton>
          {supportsScreenShare && (
            <ControlButton label={sharing ? "Dừng chia sẻ màn hình" : "Chia sẻ màn hình"} pressed={Boolean(sharing)} onClick={onShare}>
              <MonitorUp size={18} strokeWidth={1.8} />
            </ControlButton>
          )}
          {sharing && (
            <select
              className="voice__quality"
              aria-label="Chất lượng stream"
              value={quality}
              onChange={(event) => onQuality(event.target.value)}
            >
              <option value="720p30">720p 30fps</option>
              <option value="1080p30">1080p 30fps</option>
              <option value="1080p60">1080p 60fps</option>
            </select>
          )}
          <ControlButton label="Rời cuộc gọi" danger onClick={onLeave}>
            <PhoneOff size={18} strokeWidth={1.8} />
          </ControlButton>
        </div>
      </div>

      {popover && (
        <UserVolumePopover
          user={popover.person}
          x={popover.x}
          y={popover.y}
          volume={popover.screen
            ? screenSettings[popover.person.id]?.volume ?? 100
            : userSettings[popover.person.id]?.volume ?? 100}
          localMuted={popover.screen
            ? screenSettings[popover.person.id]?.muted ?? false
            : userSettings[popover.person.id]?.muted ?? false}
          onVolume={(volume) => popover.screen
            ? setScreenSettings((all) => ({
              ...all,
              [popover.person.id]: { volume: 100, muted: false, ...all[popover.person.id], volume },
            }))
            : onUserVolume(popover.person.id, volume)}
          onToggleMute={() => popover.screen
            ? setScreenSettings((all) => {
              const current = { volume: 100, muted: false, ...all[popover.person.id] };
              return {
                ...all,
                [popover.person.id]: { ...current, muted: !current.muted },
              };
            })
            : onUserLocalMute(popover.person.id)}
          onClose={() => setPopover(null)}
          title={popover.screen ? "Âm lượng stream" : undefined}
          muteLabel={popover.screen ? "Tắt tiếng stream" : undefined}
        />
      )}
    </section>
  );
}
