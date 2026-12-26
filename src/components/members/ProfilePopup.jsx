import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AtSign,
  Ban,
  Calendar,
  Clock3,
  Copy,
  Flag,
  MoreHorizontal,
  Pencil,
  Plus,
  Send,
  Server,
  Shield,
  UserCog,
  UserMinus,
  UserPlus,
  UserX,
  Users,
} from "lucide-react";
import { currentUser } from "../../data/session";
import { useOverlay } from "../../overlays/OverlayProvider";
import { useDismiss } from "../../hooks/useDismiss";
import { ROLE_LABEL } from "../../utils/roles";
import { profileHandle } from "../../utils/profile";
import { formatMemberSince } from "../../utils/time";
import "./ProfilePopup.css";
import { AvatarPhoto } from "../common/Avatar";

const ANCHOR_GAP = 12;
const PRESENCE_LABEL = {
  online: "Online",
  idle: "Idle",
  dnd: "Do Not Disturb",
  offline: "Offline",
};

export default function ProfilePopup({
  member,
  relation,
  serverRoles = [],
  canManageRoles = false,
  canManage = false,
  sharedServers = [],
  note = "",
  onLoadMutualFriends,
  x,
  y,
  onClose,
  onMessage,
  onOpenFull,
  onSendFriendRequest,
  onAcceptFriend,
  onRemoveFriend,
  onBlock,
  onReport,
  onToggleRole,
  onNickname,
  onTimeout,
  onKick,
  onBan,
  onSaveNote,
  onEditProfile,
}) {
  const ref = useRef(null);
  const { toast, showContextMenu } = useOverlay();
  const [position, setPosition] = useState({ right: 8, top: y });
  const [mutualFriends, setMutualFriends] = useState([]);
  const [noteDraft, setNoteDraft] = useState(note);
  const [noteSaving, setNoteSaving] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const margin = 8;
    const right = window.innerWidth - x + ANCHOR_GAP;
    const maxRight = window.innerWidth - el.offsetWidth - margin;
    setPosition({
      right: Math.max(margin, Math.min(right, maxRight)),
      top: Math.max(margin, Math.min(y, window.innerHeight - el.offsetHeight - margin)),
    });
  }, [x, y]);

  useDismiss(ref, true, onClose, ".member");

  useEffect(() => setNoteDraft(note), [note]);

  useEffect(() => {
    let active = true;
    setMutualFriends([]);
    if (member.id === currentUser.id) return undefined;
    onLoadMutualFriends(member.id)
      .then((friends) => active && setMutualFriends(friends))
      .catch((error) => active && toast(error.message, { tone: "info" }));
    return () => {
      active = false;
    };
  }, [member.id, onLoadMutualFriends, toast]);

  const run = async (action, success) => {
    try {
      await action();
      if (success) toast(success);
    } catch (error) {
      toast(error.message, { tone: "info" });
    }
  };

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(member.id);
      toast("Đã sao chép ID");
    } catch {
      toast("Không thể sao chép ID", { tone: "info" });
    }
  };

  const mention = () => {
    window.dispatchEvent(new CustomEvent("composer-mention", { detail: member.name }));
    toast(`Đã thêm @${member.name.split(/\s+/)[0]} vào tin nhắn`);
  };

  const openMenu = (event) => {
    const items = [];
    if (canManage) {
      items.push(
        {
          label: "Đổi biệt danh",
          icon: UserCog,
          onSelect: () => {
            const nickname = window.prompt("Biệt danh", member.nickname ?? member.name);
            if (nickname !== null) run(() => onNickname(nickname), "Đã đổi biệt danh");
          },
        },
        {
          label: "Timeout",
          icon: Clock3,
          onSelect: () => {
            const value = window.prompt("Timeout (phút)", "5");
            const minutes = Number(value);
            if (value !== null && Number.isFinite(minutes) && minutes > 0) {
              run(() => onTimeout(minutes), `Đã timeout ${minutes} phút`);
            } else if (value !== null) {
              toast("Số phút timeout không hợp lệ", { tone: "info" });
            }
          },
        },
        {
          label: "Kick thành viên",
          icon: UserMinus,
          danger: true,
          onSelect: () => run(onKick, "Đã kick thành viên"),
        },
        {
          label: "Ban thành viên",
          icon: Ban,
          danger: true,
          onSelect: () => run(onBan, "Đã ban thành viên"),
        },
        { divider: true },
      );
    }
    items.push(
      {
        label: relation?.relation === "blocked" ? "Bỏ chặn" : "Chặn",
        icon: Ban,
        danger: relation?.relation !== "blocked",
        onSelect: () => run(
          relation?.relation === "blocked" ? () => onRemoveFriend(member.id) : () => onBlock(member.id),
          relation?.relation === "blocked" ? "Đã bỏ chặn" : "Đã chặn người dùng",
        ),
      },
      { divider: true },
      {
        label: "Báo cáo",
        icon: Flag,
        danger: true,
        onSelect: () => run(() => onReport(member.id), "Đã gửi báo cáo"),
      },
      { label: "Sao chép ID", icon: Copy, onSelect: copyId },
      { label: "Nhắc tên", icon: AtSign, onSelect: mention },
    );
    showContextMenu(event, items);
  };

  const openRoleMenu = (event) => {
    showContextMenu(
      event,
      serverRoles.map((role) => ({
        label: role.name,
        icon: Shield,
        checked: (member.roles ?? []).some((item) => item.id === role.id),
        onSelect: () => run(() => onToggleRole(role.id), "Đã cập nhật vai trò"),
      })),
    );
  };

  const isSelf = member.id === currentUser.id;
  const relationType = relation?.relation;
  const memberSince = formatMemberSince(member.joinedAt);
  const accountCreated = formatMemberSince(member.accountCreatedAt);
  const customStatus = [member.customStatusEmoji, member.customStatusText].filter(Boolean).join(" ");
  const assignedRoles = member.roles?.length
    ? member.roles
    : member.role
      ? [{ id: member.role, name: ROLE_LABEL[member.role] ?? member.role, color: null }]
      : [];

  const friendAction = () => {
    if (relationType === "friend") {
      return (
        <button className="profile__action profile__action--secondary" type="button" onClick={() => run(() => onRemoveFriend(member.id), "Đã hủy kết bạn")}>
          <UserX size={15} strokeWidth={1.7} /> Hủy kết bạn
        </button>
      );
    }
    if (relationType === "pending" && relation.direction === "incoming") {
      return (
        <div className="profile__friend-actions">
          <button className="profile__action" type="button" onClick={() => run(() => onAcceptFriend(member.id), "Đã chấp nhận lời mời")}>
            Chấp nhận
          </button>
          <button className="profile__action profile__action--secondary" type="button" onClick={() => run(() => onRemoveFriend(member.id), "Đã từ chối lời mời")}>
            Từ chối
          </button>
        </div>
      );
    }
    if (relationType === "pending" && relation.direction === "outgoing") {
      return (
        <button className="profile__action profile__action--secondary" type="button" onClick={() => run(() => onRemoveFriend(member.id), "Đã hủy lời mời")}>
          Hủy lời mời
        </button>
      );
    }
    if (relationType === "blocked") {
      return (
        <button className="profile__action profile__action--secondary" type="button" onClick={() => run(() => onRemoveFriend(member.id), "Đã bỏ chặn")}>
          Bỏ chặn
        </button>
      );
    }
    return (
      <button className="profile__action profile__action--secondary" type="button" onClick={() => run(() => onSendFriendRequest(member.id), "Đã gửi lời mời kết bạn")}>
        <UserPlus size={15} strokeWidth={1.7} /> Kết bạn
      </button>
    );
  };

  return createPortal(
    <article
      className="profile"
      ref={ref}
      style={position}
      role="dialog"
      aria-label={`Hồ sơ của ${member.name}`}
    >
      <div
        className="profile__banner"
        style={member.bannerUrl ? { backgroundImage: `url("${member.bannerUrl}")` } : undefined}
      />
      {!isSelf && (
        <button className="profile__more" type="button" aria-label="Tùy chọn hồ sơ" onClick={openMenu}>
          <MoreHorizontal size={18} strokeWidth={1.8} />
        </button>
      )}

      <div className="profile__body">
        <button className="profile__avatar" type="button" aria-label={`Xem hồ sơ đầy đủ của ${member.name}`} onClick={onOpenFull}>
          <span className="profile__face" aria-hidden="true"><AvatarPhoto user={member} /></span>
          <span className="profile__status" data-status={member.presence} aria-hidden="true" />
        </button>

        <button className="profile__name-button" type="button" onClick={onOpenFull}>
          <span className="profile__name">{member.name}</span>
          <span className="profile__handle">{profileHandle(member.name)}</span>
        </button>

        <div className="profile__status-line">
          <span className="profile__presence" data-presence={member.presence}>
            {PRESENCE_LABEL[member.presence] ?? "Offline"}
          </span>
          {customStatus && <span className="profile__custom-status">{customStatus}</span>}
        </div>

        <p className="profile__bio" data-empty={!member.bio || undefined}>
          {member.bio || "Chưa có giới thiệu."}
        </p>

        <ul className="profile__roles">
          {assignedRoles.map((role) => (
            <li className="profile__chip" key={role.id}>
              <span className="profile__role-dot" style={{ background: role.color || undefined }} />
              {role.name}
            </li>
          ))}
          {canManageRoles && (
            <li>
              <button className="profile__role-add" type="button" aria-label="Gán vai trò" onClick={openRoleMenu}>
                <Plus size={14} strokeWidth={1.8} />
              </button>
            </li>
          )}
        </ul>

        {(accountCreated || memberSince) && (
          <div
            className="profile__dates"
            data-single={Boolean(accountCreated) !== Boolean(memberSince) || undefined}
          >
            {accountCreated && (
              <div className="profile__meta">
                <span className="profile__meta-label">TÀI KHOẢN TẠO</span>
                <span className="profile__meta-date">
                  <Calendar size={14} strokeWidth={1.7} aria-hidden="true" />
                  {accountCreated}
                </span>
              </div>
            )}
            {memberSince && (
              <div className="profile__meta">
                <span className="profile__meta-label">THÀNH VIÊN TỪ</span>
                <span className="profile__meta-date">
                  {memberSince}
                </span>
              </div>
            )}
          </div>
        )}

        {(mutualFriends.length > 0 || sharedServers.length > 0) && (
          <div className="profile__connections">
            {mutualFriends.length > 0 && (
              <div>
                <span className="profile__connection-label"><Users size={13} /> BẠN CHUNG</span>
                <p>{mutualFriends.slice(0, 3).map((friend) => friend.name).join(", ")}</p>
              </div>
            )}
            {!isSelf && sharedServers.length > 0 && (
              <div className="profile__connection--server">
                <span className="profile__connection-label"><Server size={13} /> SERVER CHUNG</span>
                <p>{sharedServers.slice(0, 3).map((server) => server.name).join(", ")}</p>
              </div>
            )}
          </div>
        )}

        {!isSelf && (
          <div className="profile__note">
            <label htmlFor={`profile-note-${member.id}`}>GHI CHÚ RIÊNG</label>
            <textarea
              id={`profile-note-${member.id}`}
              value={noteDraft}
              maxLength={160}
              placeholder="Chỉ bạn có thể thấy ghi chú này"
              onChange={(event) => setNoteDraft(event.target.value)}
            />
            <button
              type="button"
              disabled={noteSaving || noteDraft === note}
              onClick={async () => {
                setNoteSaving(true);
                try {
                  await onSaveNote(noteDraft);
                  toast("Đã lưu ghi chú");
                } catch (error) {
                  toast(error.message, { tone: "info" });
                } finally {
                  setNoteSaving(false);
                }
              }}
            >
              Lưu ghi chú
            </button>
          </div>
        )}

        {isSelf ? (
          <button className="profile__action" type="button" onClick={onEditProfile}>
            <Pencil size={15} strokeWidth={1.7} /> Chỉnh sửa hồ sơ
          </button>
        ) : (
          <div className="profile__actions">
            <button className="profile__action" type="button" onClick={() => run(() => onMessage(member.id), "Đã mở tin nhắn")}>
              Nhắn tin <Send size={15} strokeWidth={1.6} />
            </button>
            {friendAction()}
          </div>
        )}
      </div>
    </article>,
    document.body,
  );
}
