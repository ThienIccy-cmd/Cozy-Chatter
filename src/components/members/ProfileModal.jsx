import { CalendarDays, Send } from "lucide-react";
import Avatar from "../common/Avatar";
import Modal from "../modals/Modal";
import { ROLE_LABEL } from "../../utils/roles";
import { profileHandle } from "../../utils/profile";
import { formatDate } from "../../utils/time";
import "./ProfileModal.css";

export default function ProfileModal({ member, isSelf, onClose, onMessage, onEditProfile }) {
  return (
    <Modal title="Hồ sơ" width={460} className="profile-modal" onClose={onClose}>
      <div
        className="profile-modal__banner"
        style={member.bannerUrl ? { backgroundImage: `url("${member.bannerUrl}")` } : undefined}
      />
      <div className="profile-modal__body">
        <Avatar user={member} size={88} status={false} />
        <h2>{member.name}</h2>
        <p className="profile-modal__handle">{profileHandle(member.name)}</p>
        <p className="profile-modal__bio" data-empty={!member.bio || undefined}>
          {member.bio || "Chưa có giới thiệu."}
        </p>

        <div className="profile-modal__role">{ROLE_LABEL[member.role]}</div>
        <div className="profile-modal__meta">
          <span className="profile-modal__meta-icon" aria-hidden="true">
            <CalendarDays size={18} strokeWidth={1.7} />
          </span>
          <span className="profile-modal__meta-copy">
            <small>Ngày tham gia</small>
            <strong>{formatDate(member.joinedAt)}</strong>
          </span>
        </div>

        <button
          className="ui-btn ui-btn--primary profile-modal__action"
          type="button"
          onClick={isSelf ? onEditProfile : () => onMessage(member.id)}
        >
          {isSelf ? "Chỉnh sửa hồ sơ" : <>Nhắn tin <Send size={15} strokeWidth={1.7} /></>}
        </button>
      </div>
    </Modal>
  );
}
