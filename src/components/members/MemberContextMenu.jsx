import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Ban, Check, ChevronLeft, UserCog, UserMinus } from "lucide-react";
import { useClampedPosition } from "../../hooks/useClampedPosition";
import { useDismiss } from "../../hooks/useDismiss";
import { canChangeRole, ROLE_LABEL, ROLES } from "../../utils/roles";
import "./MemberContextMenu.css";

export default function MemberContextMenu({
  member,
  actor,
  x,
  y,
  onClose,
  onChangeRole,
  onKick,
  onBan,
}) {
  const ref = useRef(null);
  const [view, setView] = useState("main"); // "main" | "roles"
  const position = useClampedPosition(ref, x, y, view);

  useDismiss(ref, true, onClose);

  return createPortal(
    <div className="context-menu" ref={ref} style={position} role="menu">
      {view === "roles" ? (
        <>
          <button className="context-menu__item" onClick={() => setView("main")}>
            <ChevronLeft size={15} strokeWidth={1.6} />
            Vai trò
          </button>

          {ROLES.map((role) => (
            <button
              key={role}
              className="context-menu__item"
              role="menuitemradio"
              aria-checked={member.role === role}
              onClick={() => onChangeRole(role)}
            >
              {ROLE_LABEL[role]}
              {member.role === role && (
                <Check className="context-menu__check" size={15} strokeWidth={1.6} />
              )}
            </button>
          ))}
        </>
      ) : (
        <>
          {canChangeRole(actor) && (
            <button
              className="context-menu__item"
              role="menuitem"
              data-primary
              onClick={() => setView("roles")}
            >
              <UserCog size={15} strokeWidth={1.6} />
              Đổi vai trò
            </button>
          )}
          <button className="context-menu__item" role="menuitem" onClick={onKick}>
            <UserMinus size={15} strokeWidth={1.6} />
            Kick thành viên
          </button>
          <button className="context-menu__item" role="menuitem" onClick={onBan}>
            <Ban size={15} strokeWidth={1.6} />
            Ban thành viên
          </button>
        </>
      )}
    </div>,
    document.body,
  );
}