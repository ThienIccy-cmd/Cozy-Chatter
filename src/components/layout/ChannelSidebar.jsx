import { useRef, useState } from "react";
import { ChevronDown, Hash, Lock, LogOut, PhoneOff, Plus, Settings, Signal, UserPlus, Volume2 } from "lucide-react";
import { findVoicePerson } from "../../data/voice";
import { useDismiss } from "../../hooks/useDismiss";
import Avatar from "../common/Avatar";
import Tooltip from "../common/Tooltip";
import UserControlPanel from "../common/UserControlPanel";
import "./ChannelSidebar.css";

function SectionHead({ title, addLabel, onAdd }) {
  return (
    <div className="channel-sidebar__section-head">
      <h2 className="channel-sidebar__heading">{title}</h2>
      <button className="channel-sidebar__add" type="button" aria-label={addLabel} onClick={onAdd}>
        <Plus size={15} strokeWidth={1.8} />
      </button>
    </div>
  );
}

export default function ChannelSidebar({
  server,
  channels,
  activeChannelId,
  onSelectChannel,
  onCreateChannel,
  onInvite,
  onServerSettings,
  onLeave,
  unread = {},
  voice,
  voiceViewing,
  voiceSelfId,
  onJoinVoice,
  onLeaveVoice,
  muted,
  deafened,
  onToggleMute,
  onToggleDeafen,
  onSettings,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  useDismiss(menuRef, menuOpen, () => setMenuOpen(false));

  const textChannels = channels.filter((channel) => channel.kind === "text");
  const voiceChannels = channels.filter((channel) => channel.kind === "voice");

  // People shown under a voice channel: the usual crowd, plus you once you have joined
  const listFor = (channel) =>
    voice?.channelId === channel.id ? [...(channel.participants ?? []), voiceSelfId] : (channel.participants ?? []);

  const choose = (action) => () => {
    setMenuOpen(false);
    action();
  };

  return (
    <aside className="channel-sidebar" aria-label="Kênh">
      <div className="channel-sidebar__header" ref={menuRef}>
        <button
          className="channel-sidebar__server"
          type="button"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span>{server.name}</span>
          <ChevronDown className="channel-sidebar__chevron" size={16} strokeWidth={1.8} aria-hidden="true" />
        </button>

        {menuOpen && (
          <div className="server-menu glass-card" role="menu">
            <button className="menu__item" type="button" role="menuitem" onClick={choose(onInvite)}>
              <UserPlus size={15} strokeWidth={1.7} />
              <span>Mời mọi người</span>
            </button>
            <button className="menu__item" type="button" role="menuitem" onClick={choose(onServerSettings)}>
              <Settings size={15} strokeWidth={1.7} />
              <span>Cài đặt server</span>
            </button>
            <button className="menu__item" type="button" role="menuitem" data-danger onClick={choose(onLeave)}>
              <LogOut size={15} strokeWidth={1.7} />
              <span>Rời server</span>
            </button>
          </div>
        )}
      </div>

      <div className="channel-sidebar__scroll">
        <nav className="channel-sidebar__channels" aria-label="Kênh văn bản">
          <SectionHead title="Kênh văn bản" addLabel="Tạo kênh văn bản" onAdd={() => onCreateChannel("text")} />
          {textChannels.map((channel) => (
            <button
              key={channel.id}
              className="channel-sidebar__channel"
              type="button"
              aria-current={channel.id === activeChannelId ? "page" : undefined}
              data-unread={unread[channel.id]?.count > 0 || undefined}
              onClick={() => onSelectChannel(channel.id)}
            >
              {channel.private ? (
                <Lock size={17} strokeWidth={1.7} aria-label="Kênh riêng tư" />
              ) : (
                <Hash size={18} strokeWidth={1.7} aria-hidden="true" />
              )}
              <span>{channel.name}</span>
              {unread[channel.id]?.mentions > 0 && (
                <span className="channel-sidebar__mentions" aria-label={`${unread[channel.id].mentions} lượt nhắc`}>
                  {unread[channel.id].mentions}
                </span>
              )}
            </button>
          ))}
        </nav>

        <nav className="channel-sidebar__channels" aria-label="Kênh thoại">
          <SectionHead title="Kênh thoại" addLabel="Tạo kênh thoại" onAdd={() => onCreateChannel("voice")} />
          {voiceChannels.map((channel) => (
            <div key={channel.id}>
              <button
                className="channel-sidebar__channel"
                type="button"
                aria-current={voiceViewing && voice?.channelId === channel.id ? "page" : undefined}
                onClick={() => onJoinVoice(channel)}
              >
                <Volume2 size={17} strokeWidth={1.7} aria-hidden="true" />
                <span>{channel.name}</span>
              </button>

              {listFor(channel).length > 0 && (
                <ul className="channel-sidebar__people">
                  {listFor(channel).map((id) => (
                    <li key={id}>
                      <Avatar user={findVoicePerson(id)} size={20} status={false} />
                      <span>{findVoicePerson(id).name}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </nav>
      </div>

      {voice && (
        <div className="voice-status">
          <div className="voice-status__info">
            <Signal size={16} strokeWidth={1.8} aria-hidden="true" />
            <span className="voice-status__text">
              <span className="voice-status__title">Đã kết nối Voice</span>
              <span className="voice-status__sub">{voice.channelName} · 24ms</span>
            </span>
          </div>
          <Tooltip label="Rời kênh thoại">
            <button className="voice-status__leave" type="button" aria-label="Rời kênh thoại" onClick={onLeaveVoice}>
              <PhoneOff size={16} strokeWidth={1.8} />
            </button>
          </Tooltip>
        </div>
      )}

      <UserControlPanel
        muted={muted}
        deafened={deafened}
        onToggleMute={onToggleMute}
        onToggleDeafen={onToggleDeafen}
        onSettings={onSettings}
      />
    </aside>
  );
}
