import { Pencil, Send } from "lucide-react";
import Avatar from "../common/Avatar";
import Modal from "../modals/Modal";
import { ROLE_LABEL } from "../../utils/roles";
import { profileHandle } from "../../utils/profile";
import { formatMemberSince } from "../../utils/time";
import "./ProfileModal.css";

const PRESENCE_LABEL = { online: "Trực tuyến", idle: "Vắng mặt", dnd: "Đừng làm phiền", offline: "Ngoại tuyến" };

export default function ProfileModal({ member, isSelf, onClose, onMessage, onEditProfile }) {
  const customStatus = [member.customStatusEmoji, member.customStatusText].filter(Boolean).join(" ");
  const roles = member.roles?.length
    ? member.roles
    : [{ id: member.role, name: ROLE_LABEL[member.role] ?? "Thành viên" }];
  const memberSince = formatMemberSince(member.joinedAt);
  const accountCreated = formatMemberSince(member.accountCreatedAt);

  return (
    <Modal title="Hồ sơ" width={440} className="profile-modal" onClose={onClose}>
      <div
        className="profile-modal__banner"
        style={member.bannerUrl ? { backgroundImage: `url("${member.bannerUrl}")` } : undefined}
      />
      <div className="profile-modal__body">
        <div className="profile-modal__top">
          <Avatar user={member} size={92} dot={20} />
          <button
            className="ui-btn ui-btn--primary profile-modal__action"
            type="button"
            onClick={isSelf ? onEditProfile : () => onMessage(member.id)}
          >
            {isSelf ? <><Pencil size={14} /> Chỉnh sửa hồ sơ</> : <><Send size={14} /> Nhắn tin</>}
          </button>
        </div>

        <h2>{member.name}</h2>
        <p className="profile-modal__handle">
          {profileHandle(member.name)} · {PRESENCE_LABEL[member.presence] ?? "Ngoại tuyến"}
        </p>
        {customStatus && <p className="profile-modal__status">{customStatus}</p>}

        <div className="profile-modal__card">
          <section>
            <h3>Giới thiệu</h3>
            <p data-empty={!member.bio || undefined}>{member.bio || "Chưa có giới thiệu."}</p>
          </section>

          {(memberSince || accountCreated) && (
            <section className="profile-modal__dates">
              {memberSince && <div><h3>Thành viên từ</h3><p>{memberSince}</p></div>}
              {accountCreated && <div><h3>Tham gia Cozy Chatter</h3><p>{accountCreated}</p></div>}
            </section>
          )}

          <section>
            <h3>Vai trò</h3>
            <ul>
              {roles.map((role) => (
                <li key={role.id}>
                  <span style={{ background: role.color || undefined }} />
                  {role.name}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </Modal>
  );
}
