import { memo, useCallback, useMemo, useState } from "react";
import { currentUser } from "../../data/session";
import { useMembers } from "../../hooks/useMembers";
import { canChangeRole, canManage } from "../../utils/roles";
import ConfirmDialog from "../common/ConfirmDialog";
import { LoadingRow } from "../common/Spinner";
import { MemberSkeleton } from "../common/Skeleton";
import { useFirstLoad } from "../../hooks/useFirstLoad";
import MemberContextMenu from "./MemberContextMenu";
import ProfilePopup from "./ProfilePopup";
import ProfileModal from "./ProfileModal";
import "./MemberList.css";
import { AvatarPhoto } from "../common/Avatar";

const GROUPS = [
  { id: "admin", label: "Admin" },
  { id: "mod", label: "Mod" },
  { id: "online", label: "Online" },
  { id: "offline", label: "Offline" },
];

const PRESENCE_LABEL = {
  online: "Trực tuyến",
  idle: "Vắng mặt",
  dnd: "Bận",
  offline: "Ngoại tuyến",
};

const CONFIRM_TEXT = {
  kick: {
    title: "Kick",
    message: "Thành viên sẽ bị đưa ra khỏi server nhưng vẫn có thể tham gia lại bằng link mời.",
  },
  ban: {
    title: "Ban",
    message: "Thành viên sẽ bị đưa ra khỏi server và không thể tham gia lại cho đến khi được gỡ ban.",
  },
};

// Offline people always go to the last group; everyone else is grouped by role
function groupOf(member) {
  if (member.presence === "offline") return "offline";
  if (member.role === "admin" || member.role === "mod") return member.role;
  return "online";
}

function groupMembers(list) {
  return GROUPS.map((group) => ({
    ...group,
    members: list.filter((member) => groupOf(member) === group.id),
  })).filter((group) => group.members.length > 0);
}

const MemberRow = memo(function MemberRow({ member, selected, onSelect, onContextMenu }) {
  return (
    <li>
      <button
        className="member"
        data-selected={selected || undefined}
        aria-haspopup="dialog"
        aria-expanded={selected}
        aria-label={`${member.name}, ${PRESENCE_LABEL[member.presence]}`}
        onClick={(event) => onSelect(member.id, event.currentTarget.getBoundingClientRect())}
        onContextMenu={(event) => onContextMenu(member, event)}
      >
        <span className="member__avatar">
          <span className="member__face" aria-hidden="true">
            <AvatarPhoto user={member} />
          </span>
          <span className="member__status" data-status={member.presence} aria-hidden="true" />
        </span>
        <span className="member__name" data-role={member.role}>{member.name}</span>
      </button>
    </li>
  );
});

export default function MemberList({
  serverId,
  friends,
  onOpenDm,
  onSendFriendRequest,
  onAcceptFriend,
  onRemoveFriend,
  onBlock,
  onReport,
  onEditProfile,
  allMembers,
  servers,
  notes,
  onSaveNote,
  onLoadMutualFriends,
}) {
  const {
    members,
    serverRoles,
    changeRole,
    toggleRole,
    setNickname,
    setTimeout,
    kick,
    ban,
  } = useMembers(serverId);

  const [profile, setProfile] = useState(null); // { id, x, y }
  const [fullProfileId, setFullProfileId] = useState(null);
  const [menu, setMenu] = useState(null); // { id, x, y }
  const [pending, setPending] = useState(null); // { type: "kick" | "ban", id }

  const groups = useMemo(() => groupMembers(members), [members]);
  const me = members.find((member) => member.id === currentUser.id);
  const findMember = (id) => members.find((member) => member.id === id);

  const handleSelect = useCallback((id, rect) => {
    setMenu(null);
    setProfile((current) =>
      current?.id === id
        ? null
        : { id, x: rect.left, y: rect.top },
    );
  }, []);

  const handleContextMenu = useCallback(
    (member, event) => {
      event.preventDefault(); // hide the webview's own menu
      if (!canManage(me, member)) return;

      // Keyboard (Menu key) gives 0,0 as coordinates, so use the row instead
      const rect = event.currentTarget.getBoundingClientRect();
      const fromKeyboard = event.clientX === 0 && event.clientY === 0;

      setProfile(null);
      setMenu({
        id: member.id,
        x: fromKeyboard ? rect.left : event.clientX,
        y: fromKeyboard ? rect.bottom : event.clientY,
      });
    },
    [me],
  );

  const closeProfile = useCallback(() => setProfile(null), []);
  const closeMenu = useCallback(() => setMenu(null), []);
  const cancelPending = useCallback(() => setPending(null), []);

  const confirmPending = () => {
    if (pending.type === "kick") kick(pending.id);
    else ban(pending.id);
    setPending(null);
    setProfile(null);
  };

  const profileMember = profile && findMember(profile.id);
  const fullProfileMember = fullProfileId && findMember(fullProfileId);
  const menuMember = menu && findMember(menu.id);
  const pendingMember = pending && findMember(pending.id);
  const actorRolePermissions = me?.roles?.map((role) =>
    serverRoles.find((item) => item.id === role.id)?.permissions,
  ) ?? [];
  const isTargetSelf = profileMember?.id === currentUser.id;
  const canManageRoles = !isTargetSelf && (
    canChangeRole(me) || actorRolePermissions.some((permissions) => permissions?.admin)
  );
  const canModerate = !isTargetSelf && (
    canManage(me, profileMember ?? {}) ||
    actorRolePermissions.some((permissions) => permissions?.moderate || permissions?.admin)
  );
  const sharedServers = useMemo(() => {
    if (!profileMember) return [];
    const targetIds = new Set(
      allMembers.filter((member) => member.id === profileMember.id).map((member) => member.serverId),
    );
    const currentIds = new Set(
      allMembers.filter((member) => member.id === currentUser.id).map((member) => member.serverId),
    );
    return servers.filter((server) => server.id !== "home" && targetIds.has(server.id) && currentIds.has(server.id));
  }, [allMembers, profileMember, servers]);

  const loading = useFirstLoad("members", 700);

  return (
    <>
      <aside className="member-list" aria-label="Thành viên" aria-busy={loading || undefined}>
        {loading ? (
          <>
            <MemberSkeleton rows={5} />
            <LoadingRow />
          </>
        ) : (
          groups.map((group) => (
          <section className="member-group" data-group={group.id} key={group.id}>
            <h2 className="member-group__title">
              {group.label} — {group.members.length}
            </h2>

            <ul className="member-group__list">
              {group.members.map((member) => (
                <MemberRow
                  key={member.id}
                  member={member}
                  selected={member.id === profile?.id}
                  onSelect={handleSelect}
                  onContextMenu={handleContextMenu}
                />
              ))}
            </ul>
          </section>
          ))
        )}
      </aside>

      {profileMember && (
        <ProfilePopup
          member={profileMember}
          relation={friends.find((friend) => friend.userId === profileMember.id)}
          serverRoles={serverRoles}
          canManageRoles={canManageRoles}
          canManage={canModerate}
          sharedServers={sharedServers}
          note={notes[profileMember.id] ?? ""}
          onLoadMutualFriends={onLoadMutualFriends}
          x={profile.x}
          y={profile.y}
          onClose={closeProfile}
          onMessage={(id) => {
            closeProfile();
            onOpenDm(id);
          }}
          onOpenFull={() => {
            setFullProfileId(profileMember.id);
            closeProfile();
          }}
          onSendFriendRequest={onSendFriendRequest}
          onAcceptFriend={onAcceptFriend}
          onRemoveFriend={onRemoveFriend}
          onBlock={onBlock}
          onReport={onReport}
          onToggleRole={(roleId) => toggleRole(profileMember.id, roleId)}
          onNickname={(nickname) => setNickname(profileMember.id, nickname)}
          onTimeout={(minutes) => setTimeout(profileMember.id, minutes)}
          onKick={() => setPending({ type: "kick", id: profileMember.id })}
          onBan={() => setPending({ type: "ban", id: profileMember.id })}
          onSaveNote={(note) => onSaveNote(profileMember.id, note)}
          onEditProfile={() => {
            closeProfile();
            onEditProfile();
          }}
        />
      )}

      {fullProfileMember && (
        <ProfileModal
          member={fullProfileMember}
          isSelf={fullProfileMember.id === currentUser.id}
          onClose={() => setFullProfileId(null)}
          onMessage={(id) => {
            setFullProfileId(null);
            onOpenDm(id);
          }}
          onEditProfile={() => {
            setFullProfileId(null);
            onEditProfile();
          }}
        />
      )}

      {menuMember && (
        <MemberContextMenu
          member={menuMember}
          actor={me}
          x={menu.x}
          y={menu.y}
          onClose={closeMenu}
          onChangeRole={(role) => {
            changeRole(menuMember.id, role);
            setMenu(null);
          }}
          onKick={() => {
            setPending({ type: "kick", id: menuMember.id });
            setMenu(null);
          }}
          onBan={() => {
            setPending({ type: "ban", id: menuMember.id });
            setMenu(null);
          }}
        />
      )}

      {pendingMember && (
        <ConfirmDialog
          title={`${CONFIRM_TEXT[pending.type].title} ${pendingMember.name}?`}
          message={CONFIRM_TEXT[pending.type].message}
          confirmLabel={CONFIRM_TEXT[pending.type].title}
          onConfirm={confirmPending}
          onCancel={cancelPending}
        />
      )}
    </>
  );
}