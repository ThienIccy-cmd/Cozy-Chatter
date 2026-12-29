import { useRef, useState } from "react";
import { ChevronDown, Hash, Lock, LogOut, PhoneOff, Plus, Settings, Signal, UserPlus, Volume2 } from "lucide-react";
import { findVoicePerson } from "../../data/voice";
import { useCollapsedCategories } from "../../hooks/useCollapsedCategories";
import { useDismiss } from "../../hooks/useDismiss";
import Avatar from "../common/Avatar";
import Tooltip from "../common/Tooltip";
import UserPanel from "../common/UserPanel";
import "./ChannelSidebar.css";
import { ChannelIcon, channelTint } from "../common/ChannelStyle";

function SectionHead({ title, addLabel, onAdd, collapsed, hidden, onToggle }) {
  return (
    <div className="channel-sidebar__section-head">
      <h2 className="channel-sidebar__heading">
        <button className="channel-sidebar__toggle" type="button" aria-expanded={!collapsed} onClick={onToggle}>
          <ChevronDown className="channel-sidebar__fold" size={12} strokeWidth={2.2} aria-hidden="true" />
          {title}
          {collapsed && hidden > 0 && <span className="channel-sidebar__hidden" aria-label={`${hidden} kênh đang ẩn`}>{hidden}</span>}
        </button>
      </h2>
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
  user,
  muted,
  deafened,
  onToggleMute,
  onToggleDeafen,
  onOpenUserSettings,
  onChannelSettings,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  useDismiss(menuRef, menuOpen, () => setMenuOpen(false));

  const [collapsed, toggleCategory] = useCollapsedCategories(server.id);
  const allText = channels.filter((channel) => channel.kind === "text");
  const allVoice = channels.filter((channel) => channel.kind === "voice");

  // A folded category still shows what you would not want to lose sight of:
  // the channel you are in and channels that mention you; for voice, the room you are connected to.
  const textChannels = collapsed.text
    ? allText.filter((channel) => channel.id === activeChannelId || unread[channel.id]?.mentions > 0)
    : allText;
  const voiceChannels = collapsed.voice ? allVoice.filter((channel) => channel.id === voice?.channelId) : allVoice;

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
          <SectionHead title="Kênh văn bản" addLabel="Tạo kênh văn bản" onAdd={() => onCreateChannel("text")} collapsed={collapsed.text} hidden={allText.length - textChannels.length} onToggle={() => toggleCategory("text")} />
          {textChannels.map((channel) => (
            <div className="channel-row" key={channel.id}>
            <button
              className="channel-sidebar__channel"
              type="button"
              aria-current={channel.id === activeChannelId ? "page" : undefined}
              data-unread={unread[channel.id]?.count > 0 || undefined}
              onClick={() => onSelectChannel(channel.id)}
            >
              {channel.private ? (
                <Lock size={17} strokeWidth={1.7} aria-label="Kênh riêng tư" />
              ) : (
                <ChannelIcon channel={channel} fallback={Hash} />
              )}
              <span style={channelTint(channel)}>{channel.name}</span>
              {unread[channel.id]?.mentions > 0 && (
                <span className="channel-sidebar__mentions" aria-label={`${unread[channel.id].mentions} lượt nhắc`}>
                  {unread[channel.id].mentions}
                </span>
              )}
            </button>
            <button className="channel-row__gear" type="button" aria-label={`Cài đặt channel ${channel.name}`} onClick={() => onChannelSettings(channel)}>
              <Settings size={14} strokeWidth={1.7} />
            </button>
            </div>
          ))}
        </nav>

        <nav className="channel-sidebar__channels" aria-label="Kênh thoại">
          <SectionHead title="Kênh thoại" addLabel="Tạo kênh thoại" onAdd={() => onCreateChannel("voice")} collapsed={collapsed.voice} hidden={allVoice.length - voiceChannels.length} onToggle={() => toggleCategory("voice")} />
          {voiceChannels.map((channel) => (
            <div key={channel.id}>
              <div className="channel-row">
              <button
                className="channel-sidebar__channel"
                type="button"
                aria-current={voiceViewing && voice?.channelId === channel.id ? "page" : undefined}
                onClick={() => onJoinVoice(channel)}
              >
                <ChannelIcon channel={channel} fallback={Volume2} size={17} />
                <span style={channelTint(channel)}>{channel.name}</span>
              </button>
              <button className="channel-row__gear" type="button" aria-label={`Cài đặt channel ${channel.name}`} onClick={() => onChannelSettings(channel)}>
                <Settings size={14} strokeWidth={1.7} />
              </button>
              </div>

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

      <UserPanel
        user={user}
        muted={muted}
        deafened={deafened}
        onToggleMute={onToggleMute}
        onToggleDeafen={onToggleDeafen}
        onOpenSettings={onOpenUserSettings}
      />
    </aside>
  );
}
