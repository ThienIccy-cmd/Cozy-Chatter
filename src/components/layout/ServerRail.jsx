import { memo } from "react";
import { AtSign, MessageSquare, StickyNote, Star, Plus } from "lucide-react";
import "./ServerRail.css";

const ICONS = { dm: AtSign, home: MessageSquare, note: StickyNote, star: Star };
const FOLDER_DOT_OPACITY = [0.82, 0.66, 0.72, 0.55];

function FolderGlyph() {
  return (
    <span className="folder">
      {FOLDER_DOT_OPACITY.map((opacity) => (
        <i key={opacity} className="folder__dot" style={{ "--opacity": opacity }} />
      ))}
    </span>
  );
}

const ServerIcon = memo(function ServerIcon({ server, active, onSelect }) {
  const Icon = ICONS[server.icon];
  const state = active ? "active" : server.unread ? "unread" : "idle";

  return (
    <div className="server" data-state={state}>
      <span className="server__indicator" />

      <button
        className="server__button"
        data-kind={server.kind ?? "default"}
        data-accent={!server.iconUrl && server.accent && server.label ? "" : undefined}
        style={!server.iconUrl && server.accent && server.label ? { "--server-accent": server.accent } : undefined}
        aria-label={server.name}
        aria-current={active || undefined}
        onClick={() => onSelect(server.id)}
      >
        {server.iconUrl && <img className="server__image" src={server.iconUrl} alt="" draggable={false} />}
        {Icon && <Icon size={24} strokeWidth={1.6} />}
        {server.label && <span className="server__label">{server.label}</span>}
        {server.kind === "folder" && <FolderGlyph />}
        {server.mentions > 0 && <span className="server__badge">{server.mentions}</span>}
      </button>

      <span className="server__tooltip" role="tooltip">
        {server.name}
      </span>
    </div>
  );
});

export default function ServerRail({ servers, activeId, onSelect, onAdd }) {
  return (
    <nav className="server-rail" aria-label="Danh sách server">
      {servers.map((server, index) => (
        <div className="server-rail__item" key={server.id}>
          <ServerIcon
            server={server}
            active={server.id === activeId}
            onSelect={onSelect}
          />
          {index === 0 && <div className="server-rail__divider" />}
        </div>
      ))}

      <button className="server-rail__add" type="button" aria-label="Thêm server" onClick={onAdd}>
        <Plus size={24} strokeWidth={1.6} />
      </button>
    </nav>
  );
}