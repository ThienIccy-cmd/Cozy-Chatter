import { memo, useCallback, useEffect, useRef, useState } from "react";
import { AtSign, MessageSquare, StickyNote, Star, Plus } from "lucide-react";
import "./ServerRail.css";

const ICONS = { dm: AtSign, home: MessageSquare, note: StickyNote, star: Star };

const targetAt = (x, y, sourceId) => {
  const candidates = [...document.querySelectorAll(".server-rail__item")];
  let best = null;

  for (const item of candidates) {
    const rect = item.getBoundingClientRect();
    const id = item.dataset.serverId;
    if (!id || id === sourceId || id === "home") continue;
    if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) continue;
    if (!best || rect.width * rect.height < best.rect.width * best.rect.height) {
      best = { item, id, rect };
    }
  }

  if (!best) return null;

  const iconRect = best.item.firstElementChild?.getBoundingClientRect() ?? best.rect;
  const relativeY = (y - iconRect.top) / iconRect.height;
  return {
    id: best.id,
    position: relativeY < 0.18 ? "before" : relativeY > 0.82 ? "after" : "group",
  };
};

function FolderGlyph({ servers }) {
  return (
    <span className="folder">
      {servers.slice(0, 4).map((server) => {
        const Icon = ICONS[server.icon];
        return (
          <span
            key={server.id}
            className="folder__server"
            style={server.accent ? { "--folder-accent": server.accent } : undefined}
          >
            {server.iconUrl ? (
              <img src={server.iconUrl} alt="" draggable={false} loading="lazy" decoding="async" />
            ) : Icon ? (
              <Icon size={10} strokeWidth={1.8} />
            ) : (
              server.label
            )}
          </span>
        );
      })}
    </span>
  );
}

const ServerIcon = memo(function ServerIcon({ server, active, onSelect, onPointerDown, folderServers }) {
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
        onPointerDown={onPointerDown}
      >
        {server.iconUrl && <img className="server__image" src={server.iconUrl} alt="" draggable={false} loading="lazy" decoding="async" />}
        {Icon && <Icon size={24} strokeWidth={1.6} />}
        {server.label && <span className="server__label">{server.label}</span>}
        {server.kind === "folder" && <FolderGlyph servers={folderServers} />}
        {server.mentions > 0 && <span className="server__badge">{server.mentions}</span>}
      </button>

      <span className="server__tooltip" role="tooltip">
        {server.name}
      </span>
    </div>
  );
});

export default function ServerRail({ servers, activeId, onSelect, onAdd, onReorder }) {
  const [draggedId, setDraggedId] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const [openFolders, setOpenFolders] = useState(new Set());
  const draggedIdRef = useRef(null);
  const dropTargetRef = useRef(null);
  const dragCandidateRef = useRef(null);
  const suppressClickRef = useRef(false);

  const finishDrag = () => {
    draggedIdRef.current = null;
    dropTargetRef.current = null;
    dragCandidateRef.current = null;
    setDraggedId(null);
    setDropTarget(null);
  };

  const handlePointerDown = useCallback((event, serverId) => {
    if (event.button !== 0 || serverId === "home") return;
    dragCandidateRef.current = {
      id: serverId,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      dragging: false,
    };
  }, []);

  const handlePointerMove = useCallback((event) => {
    const candidate = dragCandidateRef.current;
    if (!candidate || candidate.pointerId !== event.pointerId) return;

    const distance = Math.hypot(event.clientX - candidate.startX, event.clientY - candidate.startY);
    if (!candidate.dragging && distance < 5) return;

    event.preventDefault();
    candidate.dragging = true;
    draggedIdRef.current = candidate.id;
    setDraggedId(candidate.id);

    const target = targetAt(event.clientX, event.clientY, candidate.id);
    if (!target) {
      dropTargetRef.current = null;
      setDropTarget(null);
      return;
    }
    dropTargetRef.current = target;
    setDropTarget(target);
  }, []);

  const handlePointerUp = useCallback((event) => {
    const candidate = dragCandidateRef.current;
    if (!candidate || candidate.pointerId !== event.pointerId) return;

    if (candidate.dragging) {
      const target = targetAt(event.clientX, event.clientY, candidate.id) ?? dropTargetRef.current;
      if (target?.id && target.id !== candidate.id) {
        onReorder(candidate.id, target.id, target.position);
      }
      suppressClickRef.current = true;
      setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    }

    finishDrag();
  }, [onReorder]);

  useEffect(() => {
    window.addEventListener("pointermove", handlePointerMove, { passive: false });
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", finishDrag);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", finishDrag);
    };
  }, [handlePointerMove, handlePointerUp]);

  useEffect(() => {
    const folder = servers.find(
      (server) => server.kind === "folder" && server.serverIds.length > 0,
    );
    if (folder) {
      setOpenFolders((current) =>
        current.has(folder.id) ? current : new Set([...current, folder.id]),
      );
    }
  }, [servers]);

  const groupedIds = new Set(
    servers.flatMap((server) => server.kind === "folder" ? server.serverIds : []),
  );
  const visibleServers = servers.filter((server) => !groupedIds.has(server.id));

  const renderServer = (server, nested = false) => {
    const isFolder = server.kind === "folder";
    const isOpen = openFolders.has(server.id);
    const active = isFolder
      ? server.serverIds.includes(activeId)
      : server.id === activeId;
    const children = isFolder
      ? server.serverIds.map((id) => servers.find((item) => item.id === id)).filter(Boolean)
      : [];

    return (
      <div
        className={`server-rail__item${nested ? " server-rail__item--nested" : ""}`}
        key={server.id}
        data-server-id={server.id}
        data-dragging={draggedId === server.id || undefined}
        data-drop-position={dropTarget?.id === server.id ? dropTarget.position : undefined}
      >
        <ServerIcon
          server={server}
          active={active}
          onSelect={() => {
            if (suppressClickRef.current) return;
            if (isFolder) {
              setOpenFolders((current) => {
                  const next = new Set(current);
                  if (next.has(server.id)) next.delete(server.id);
                  else next.add(server.id);
                  return next;
                });
            } else {
              onSelect(server.id);
            }
          }}
          onPointerDown={(event) => handlePointerDown(event, server.id)}
          folderServers={children}
        />

        {isFolder && isOpen && (
          <div className="server-rail__folder-children">
            {children.map((child) => renderServer(child, true))}
          </div>
        )}
      </div>
    );
  };

  return (
    <nav className="server-rail" aria-label="Danh sách server">
      {visibleServers.map((server, index) => (
        <div key={server.id} className="server-rail__slot">
          {renderServer(server)}
          {index === 0 && <div className="server-rail__divider" />}
        </div>
      ))}

      <button className="server-rail__add" type="button" aria-label="Thêm server" onClick={onAdd}>
        <Plus size={24} strokeWidth={1.6} />
      </button>
    </nav>
  );
}