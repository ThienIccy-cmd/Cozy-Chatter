import { useRef, useState } from "react";
import { ChevronDown, Hash, Lock, LogOut, Plus, Settings, UserPlus, Volume2 } from "lucide-react";
import { users } from "../../data/mock";
import { useDismiss } from "../../hooks/useDismiss";
import Avatar from "../common/Avatar";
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
  onSettings,
  onLeave,
  onVoiceClick,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  useDismiss(menuRef, menuOpen, () => setMenuOpen(false));

  const textChannels = channels.filter((channel) => channel.kind === "text");
  const voiceChannels = channels.filter((channel) => channel.kind === "voice");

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
            <button className="menu__item" type="button" role="menuitem" onClick={choose(onSettings)}>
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
              onClick={() => onSelectChannel(channel.id)}
            >
              {channel.private ? (
                <Lock size={17} strokeWidth={1.7} aria-label="Kênh riêng tư" />
              ) : (
                <Hash size={18} strokeWidth={1.7} aria-hidden="true" />
              )}
              <span>{channel.name}</span>
            </button>
          ))}
        </nav>

        <nav className="channel-sidebar__channels" aria-label="Kênh thoại">
          <SectionHead title="Kênh thoại" addLabel="Tạo kênh thoại" onAdd={() => onCreateChannel("voice")} />
          {voiceChannels.map((channel) => (
            <div key={channel.id}>
              <button className="channel-sidebar__channel" type="button" onClick={onVoiceClick}>
                <Volume2 size={17} strokeWidth={1.7} aria-hidden="true" />
                <span>{channel.name}</span>
              </button>

              {channel.participants?.length > 0 && (
                <ul className="channel-sidebar__people">
                  {channel.participants.map((id) => (
                    <li key={id}>
                      <Avatar user={users[id]} size={20} status={false} />
                      <span>{users[id].name}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </nav>
      </div>
    </aside>
  );
}
