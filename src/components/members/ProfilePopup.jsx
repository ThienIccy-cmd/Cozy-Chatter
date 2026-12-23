import { useRef } from "react";
import { createPortal } from "react-dom";
import { Send } from "lucide-react";
import { currentUser } from "../../data/session";
import { useClampedPosition } from "../../hooks/useClampedPosition";
import { useDismiss } from "../../hooks/useDismiss";
import { ROLE_LABEL } from "../../utils/roles";
import { formatDate } from "../../utils/time";
import "./ProfilePopup.css";

export default function ProfilePopup({ member, x, y, onClose, onMessage }) {
  const ref = useRef(null);
  const position = useClampedPosition(ref, x, y);

  // Clicking a member row is handled by the list (it toggles the popup)
  useDismiss(ref, true, onClose, ".member");

  return createPortal(
    <article
      className="profile"
      ref={ref}
      style={position}
      role="dialog"
      aria-label={`Hồ sơ của ${member.name}`}
    >
      <div className="profile__banner" />

      <div className="profile__body">
        <div className="profile__avatar">
          <span className="profile__face" aria-hidden="true">{member.initial}</span>
          <span className="profile__status" data-status={member.presence} aria-hidden="true" />
        </div>

        <h2 className="profile__name">{member.name}</h2>
        <p className="profile__bio" data-empty={!member.bio || undefined}>
          {member.bio || "Chưa có giới thiệu."}
        </p>

        <ul className="profile__roles">
          <li className="profile__chip">{ROLE_LABEL[member.role]}</li>
        </ul>

        <dl className="profile__meta">
          <dt>Ngày tham gia</dt>
          <dd>{formatDate(member.joinedAt)}</dd>
        </dl>

        {member.id !== currentUser.id && (
          <button className="profile__action" onClick={onMessage}>
            Nhắn riêng
            <Send size={15} strokeWidth={1.6} />
          </button>
        )}
      </div>
    </article>,
    document.body,
  );
}