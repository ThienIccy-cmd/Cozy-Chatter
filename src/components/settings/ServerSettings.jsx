import { useRef, useState } from "react";
import { Ban, Check, Copy, Hash, ImagePlus, Info, Link as LinkIcon, Lock, Plus, ScrollText, ShieldCheck, Smile, Trash2, Users, Volume2 } from "lucide-react";
import { useOverlay } from "../../overlays/OverlayProvider";
import { DESCRIPTION_MAX, inviteCode, PERMISSIONS, ROLE_COLORS, SERVER_ACCENTS, SERVER_DEFAULTS } from "../../data/servers";
import Avatar from "../common/Avatar";
import EmptyState from "../common/EmptyState";
import { Card, DangerZone, Field, Group, Page, Segmented, SettingsShell, ToggleRow } from "./parts";
import "../modals/server-wizard/wizard.css";
import RoleMembers from "./RoleMembers";

const MAX_ICON_BYTES = 2 * 1024 * 1024;

const NOTIFICATION_LABEL = { all: "Tất cả tin nhắn", mentions: "Chỉ khi được nhắc" };

// The settings the create-server wizard collects (older servers fall back to defaults)
const generalFrom = (server) => ({
  description: server.description ?? SERVER_DEFAULTS.description,
  accent: server.accent ?? SERVER_DEFAULTS.accent,
  privacy: server.privacy ?? SERVER_DEFAULTS.privacy,
  requireVerified: Boolean(server.requireVerified),
  defaultNotifications: server.defaultNotifications ?? SERVER_DEFAULTS.defaultNotifications,
});

const seedInvites = (serverId) =>
  [
    { id: "i1", code: inviteCode(`${serverId}:7d`), expiry: "7 ngày", uses: 5 },
    { id: "i2", code: inviteCode(`${serverId}:never`), expiry: "Không bao giờ", uses: 12 },
    { id: "i3", code: inviteCode(`${serverId}:1d`), expiry: "1 ngày", uses: 0 },
  ].slice(0, serverId === "mono" ? 3 : 1);

// Two-step delete: the first click asks, the second one does it
function ConfirmButton({ label, confirmLabel = "Xác nhận xóa", onConfirm, disabled, title }) {
  const [asking, setAsking] = useState(false);
  return asking ? (
    <span className="sconfirm">
      <button className="ui-btn ui-btn--danger sbtn-small" type="button" autoFocus onClick={onConfirm}>{confirmLabel}</button>
      <button className="ui-btn ui-btn--ghost sbtn-small" type="button" onClick={() => setAsking(false)}>Hủy</button>
    </span>
  ) : (
    <button className="ui-btn ui-btn--secondary sbtn-small" type="button" disabled={disabled} title={title} onClick={() => setAsking(true)}>
      {label}
    </button>
  );
}

// ---------- Overview ----------
function OverviewPage({ server, draft, setDraft, stats, goto }) {
  const { toast } = useOverlay();
  const fileRef = useRef(null);

  const handleFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast("Hãy chọn một tệp ảnh.", { tone: "info" });
    if (file.size > MAX_ICON_BYTES) return toast("Ảnh tối đa 2 MB.", { tone: "info" });
    const reader = new FileReader();
    reader.onload = () => setDraft({ ...draft, iconUrl: reader.result });
    reader.readAsDataURL(file);
  };

  const tiles = [
    { page: "emoji", label: `Emoji (${stats.emoji})` },
    { page: "invites", label: `Lời mời (${stats.invites} link)` },
    { page: "members", label: `Thành viên (${stats.members})` },
    { page: "bans", label: `Danh sách ban (${stats.bans})` },
  ];

  return (
    <Page title="Tổng quan Server & Quản trị nhanh">
      <div className="soverview">
        <button className="sicon" type="button" aria-label="Tải ảnh biểu tượng server" onClick={() => fileRef.current?.click()}>
          {draft.iconUrl ? <img src={draft.iconUrl} alt="" /> : draft.name.trim()[0]?.toUpperCase() || server.label}
          <span className="sicon__badge"><ImagePlus size={12} strokeWidth={2} /></span>
        </button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={handleFile} />
        <div className="soverview__fields">
          <Field label="Tên server" htmlFor="server-name-input" hint="Tải ảnh biểu tượng (khuyến nghị 512×512px, PNG hoặc JPG).">
            <input id="server-name-input" className="ui-input sinput" maxLength={40} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </Field>
          {draft.iconUrl && (
            <button className="ui-btn ui-btn--ghost sbtn-small" type="button" onClick={() => setDraft({ ...draft, iconUrl: null })}>Gỡ ảnh</button>
          )}
        </div>
      </div>

      <Field label="Mô tả ngắn" htmlFor="server-desc" hint={`${draft.description.length}/${DESCRIPTION_MAX}`}>
        <textarea id="server-desc" className="ui-input sinput sbio" rows={3} maxLength={DESCRIPTION_MAX} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
      </Field>

      {!draft.iconUrl && server.label && (
        <Field label="Màu của server" hint="Dùng cho biểu tượng chữ cái khi server không có ảnh.">
          <div className="swatches" role="radiogroup" aria-label="Màu của server">
            {SERVER_ACCENTS.map((color) => (
              <button key={color} className="swatch" type="button" role="radio" aria-checked={draft.accent === color} aria-label={color} style={{ background: color }} onClick={() => setDraft({ ...draft, accent: color })}>
                {draft.accent === color && <Check size={12} strokeWidth={3} />}
              </button>
            ))}
          </div>
        </Field>
      )}

      <Group title="Quyền tham gia">
        <div className="wradios" role="radiogroup" aria-label="Quyền tham gia">
          {[["invite", "Chỉ người được mời", "Cần link do bạn tạo."], ["public", "Công khai", "Ai có link cũng vào được."]].map(([value, title, text]) => (
            <button key={value} className="ui-option" type="button" role="radio" aria-checked={draft.privacy === value} onClick={() => setDraft({ ...draft, privacy: value })}>
              <span><b>{title}</b><small>{text}</small></span>
            </button>
          ))}
        </div>
        <Card>
          <ToggleRow title="Yêu cầu xác minh email" description="Thành viên mới phải xác minh email trước khi nhắn tin." checked={draft.requireVerified} onChange={(requireVerified) => setDraft({ ...draft, requireVerified })} />
          <div className="srow">
            <div className="srow__text">
              <p className="srow__title">Thông báo mặc định cho thành viên mới</p>
            </div>
            <Segmented label="Thông báo mặc định" options={["all", "mentions"]} value={draft.defaultNotifications} onChange={(defaultNotifications) => setDraft({ ...draft, defaultNotifications })} format={(value) => NOTIFICATION_LABEL[value]} />
          </div>
        </Card>
      </Group>

      <Group title="Quản trị nhanh">
        <div className="sstats">
          {tiles.map((tile) => (
            <button key={tile.page} className="sstat" type="button" onClick={() => goto(tile.page)}>{tile.label}</button>
          ))}
        </div>
      </Group>
    </Page>
  );
}

// ---------- Roles ----------
function RolesPage({ draft, setDraft, members, savedRoleIds }) {
  const [selectedId, setSelectedId] = useState(draft.roles[0].id);
  const role = draft.roles.find((item) => item.id === selectedId) ?? draft.roles[0];
  const count = (item) => members.filter((member) => member.role === item.id).length;
  const update = (patch) => setDraft({ ...draft, roles: draft.roles.map((item) => (item.id === role.id ? { ...item, ...patch } : item)) });

  const create = () => {
    const id = crypto.randomUUID();
    const fresh = { id, name: "Vai trò mới", color: null, builtin: false, permissions: { view: true, channels: false, invite: false, pin: false, moderate: false, admin: false } };
    setDraft({ ...draft, roles: [...draft.roles, fresh] });
    setSelectedId(id);
  };

  const remove = () => {
    setDraft({ ...draft, roles: draft.roles.filter((item) => item.id !== role.id) });
    setSelectedId("member");
  };

  return (
    <Page title="Vai trò và quyền" wide>
      <div className="sroles">
        <div className="sroles__list">
          <button className="ui-btn ui-btn--secondary sbtn-small" type="button" onClick={create}>
            <Plus size={14} strokeWidth={2} /> Tạo vai trò
          </button>
          <div role="listbox" aria-label="Vai trò">
            {draft.roles.map((item) => (
              <button key={item.id} className="srole" type="button" role="option" aria-selected={item.id === role.id} onClick={() => setSelectedId(item.id)}>
                <i className="srole__dot" style={{ background: item.color ?? "var(--text-muted)" }} />
                <span className="srole__text">
                  <span className="srole__name">{item.name || "(Chưa đặt tên)"}</span>
                  <span className="srole__count">{count(item)} thành viên</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="sroles__editor">
          <Field label="Tên vai trò" htmlFor="role-name">
            <input id="role-name" className="ui-input sinput" maxLength={24} value={role.name} onChange={(e) => update({ name: e.target.value })} />
          </Field>

          <Field label="Màu vai trò">
            <div className="swatches" role="radiogroup" aria-label="Màu vai trò">
              {ROLE_COLORS.map((color) => (
                <button
                  key={color ?? "none"}
                  className="swatch"
                  type="button"
                  role="radio"
                  aria-checked={role.color === color}
                  aria-label={color ?? "Mặc định"}
                  data-none={color === null || undefined}
                  style={color ? { background: color } : undefined}
                  onClick={() => update({ color })}
                >
                  {role.color === color && <Check size={12} strokeWidth={3} />}
                </button>
              ))}
            </div>
            {(role.id === "admin" || role.id === "mod") && <p className="ui-hint">Tên của vai trò này được tô màu trong tin nhắn và danh sách thành viên.</p>}
          </Field>

          <Group title="Quyền hạn">
            <Card>
              {PERMISSIONS.map((permission) => (
                <ToggleRow
                  key={permission.id}
                  title={permission.label}
                  checked={Boolean(role.permissions[permission.id])}
                  onChange={(on) => update({ permissions: { ...role.permissions, [permission.id]: on } })}
                />
              ))}
            </Card>
            <p className="ui-hint">Quyền hạn được lưu cho từng vai trò; việc áp dụng thật sẽ có khi có máy chủ.</p>
          </Group>

          {!role.builtin && (
            <div><button className="ui-btn ui-btn--secondary sbtn-small" type="button" onClick={remove}>Xóa vai trò này</button></div>
          )}
        </div>
      </div>
      <RoleMembers key={role.id} roleId={role.id} members={members} roleSaved={savedRoleIds.includes(role.id)} />
    </Page>
  );
}

// ---------- Channels ----------
function ChannelsPage({ channels, onEditChannel, onCreateChannel, onDeleteChannel }) {
  const textCount = channels.filter((channel) => channel.kind === "text").length;
  return (
    <Page title="Channel" description="Tạo, chỉnh sửa hoặc xóa kênh của server.">
      <div className="srow-actions">
        <button className="ui-btn ui-btn--primary sbtn-small" type="button" onClick={() => onCreateChannel("text")}>Tạo kênh chat</button>
        <button className="ui-btn ui-btn--secondary sbtn-small" type="button" onClick={() => onCreateChannel("voice")}>Tạo kênh thoại</button>
      </div>
      <Card>
        {channels.map((channel) => {
          const Icon = channel.kind === "voice" ? Volume2 : channel.private ? Lock : Hash;
          const lastText = channel.kind === "text" && textCount === 1;
          return (
            <div className="srow" key={channel.id}>
              <div className="schannel">
                <Icon size={16} strokeWidth={1.7} aria-hidden="true" />
                <div className="srow__text">
                  <p className="srow__title">{channel.name}</p>
                  <p className="srow__desc">{channel.kind === "voice" ? "Kênh thoại" : channel.private ? "Kênh chat riêng tư" : "Kênh chat"}</p>
                </div>
              </div>
              <span className="sconfirm">
                <button className="ui-btn ui-btn--secondary sbtn-small" type="button" onClick={() => onEditChannel(channel)}>Sửa</button>
                <ConfirmButton label="Xóa" disabled={lastText} title={lastText ? "Server cần ít nhất một kênh chat" : undefined} onConfirm={() => onDeleteChannel(channel)} />
              </span>
            </div>
          );
        })}
      </Card>
    </Page>
  );
}

// ---------- Invites ----------
function InvitesPage({ serverId }) {
  const { toast } = useOverlay();
  const [invites, setInvites] = useState(() => seedInvites(serverId));

  const copy = async (code) => {
    try {
      await navigator.clipboard.writeText(`https://cozychatter.gg/${code}`);
      toast("Đã sao chép liên kết mời");
    } catch {
      toast("Không thể sao chép tự động.", { tone: "info" });
    }
  };

  const create = () =>
    setInvites((list) => [{ id: `i-${Date.now()}`, code: inviteCode(`${serverId}:${Date.now()}`), expiry: "7 ngày", uses: 0 }, ...list]);

  return (
    <Page title="Lời mời" description="Các link đang cho phép người khác vào server.">
      <div className="srow-actions"><button className="ui-btn ui-btn--primary sbtn-small" type="button" onClick={create}>Tạo link mới</button></div>
      {invites.length === 0 ? (
        <EmptyState icon={LinkIcon} title="Không có link mời nào" description="Tạo một link để mời bạn bè vào server." />
      ) : (
        <Card>
          {invites.map((invite) => (
            <div className="srow" key={invite.id}>
              <div className="srow__text">
                <p className="srow__title">cozychatter.gg/{invite.code}</p>
                <p className="srow__desc">Hết hạn: {invite.expiry} · {invite.uses} lượt dùng</p>
              </div>
              <span className="sconfirm">
                <button className="ui-btn ui-btn--secondary sbtn-small" type="button" onClick={() => copy(invite.code)}><Copy size={12} strokeWidth={2} /> Sao chép</button>
                <ConfirmButton label="Thu hồi" confirmLabel="Xác nhận thu hồi" onConfirm={() => setInvites((list) => list.filter((item) => item.id !== invite.id))} />
              </span>
            </div>
          ))}
        </Card>
      )}
    </Page>
  );
}

// ---------- Members & bans ----------
function MembersPage({ members, roles }) {
  const roleName = (id) => roles.find((role) => role.id === id)?.name ?? id;
  return (
    <Page title="Thành viên" description={`${members.length} thành viên trong server.`}>
      <Card>
        {members.map((member) => (
          <div className="srow" key={member.id}>
            <div className="schannel">
              <Avatar user={member} size={32} />
              <p className="srow__title">{member.name}</p>
            </div>
            <span className="srole-chip">{roleName(member.role)}</span>
          </div>
        ))}
      </Card>
    </Page>
  );
}

function BansPage({ bans, onUnban }) {
  return (
    <Page title="Danh sách ban" description="Những người không thể vào lại server.">
      {bans.length === 0 ? (
        <EmptyState icon={Ban} title="Chưa ban ai" description="Người bị ban sẽ hiện ở đây." />
      ) : (
        <Card>
          {bans.map((ban) => (
            <div className="srow" key={ban.id}>
              <div className="srow__text">
                <p className="srow__title">{ban.name}</p>
                <p className="srow__desc">{ban.reason} · {ban.date}</p>
              </div>
              <button className="ui-btn ui-btn--secondary sbtn-small" type="button" onClick={() => onUnban(ban.id)}>Gỡ ban</button>
            </div>
          ))}
        </Card>
      )}
    </Page>
  );
}

// ---------- Delete ----------
function DeletePage({ server, onDelete }) {
  const [typed, setTyped] = useState("");
  return (
    <Page title="Xóa server">
      <DangerZone title="Xóa vĩnh viễn server này" description={`Toàn bộ kênh và tin nhắn của “${server.name}” sẽ biến mất và không thể khôi phục.`}>
        <Field label={`Nhập tên server (${server.name}) để xác nhận`} htmlFor="delete-confirm">
          <input id="delete-confirm" className="ui-input sinput" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
        </Field>
        <button className="ui-btn ui-btn--danger sbtn-small" type="button" disabled={typed.trim() !== server.name} onClick={onDelete}>Xóa server</button>
      </DangerZone>
    </Page>
  );
}

// ---------- Screen ----------
export default function ServerSettings({
  server,
  channels,
  roles,
  bans,
  members,
  initialPage = "overview",
  onSave,
  onEditChannel,
  onCreateChannel,
  onDeleteChannel,
  onUnban,
  onDeleteServer,
  onClose,
}) {
  const { toast } = useOverlay();
  const [page, setPage] = useState(initialPage);
  const saved = { name: server.name, iconUrl: server.iconUrl ?? null, roles, ...generalFrom(server) };
  const [draft, setDraft] = useState(saved);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const inviteCount = seedInvites(server.id).length;

  const save = () => {
    if (draft.name.trim().length < 2) {
      setPage("overview");
      return toast("Tên server cần ít nhất 2 ký tự.", { tone: "info" });
    }
    if (draft.roles.some((role) => !role.name.trim())) {
      setPage("roles");
      return toast("Tên vai trò không được để trống.", { tone: "info" });
    }
    onSave({ ...draft, name: draft.name.trim(), description: draft.description.trim() });
    setDraft({ ...draft, name: draft.name.trim(), description: draft.description.trim() });
    toast("Đã lưu thay đổi");
  };

  const nav = [
    {
      heading: server.name,
      items: [
        { id: "overview", label: "Tổng quan", icon: Info },
        { id: "roles", label: "Vai trò và quyền", icon: ShieldCheck },
        { id: "channels", label: "Channel", icon: Hash },
        { id: "emoji", label: "Emoji", icon: Smile },
        { id: "invites", label: "Lời mời", icon: LinkIcon },
        { id: "members", label: "Thành viên", icon: Users },
        { id: "bans", label: "Danh sách ban", icon: Ban },
        { id: "audit", label: "Nhật ký hoạt động", icon: ScrollText, badge: "Làm sau", disabled: true },
      ],
    },
    { items: [{ id: "delete", label: "Xóa server", icon: Trash2, danger: true }] },
  ];

  return (
    <SettingsShell label={`Cài đặt server ${server.name}`} nav={nav} active={page} onSelect={setPage} onClose={onClose} dirty={dirty} onSave={save} onReset={() => setDraft(saved)}>
      {page === "overview" && <OverviewPage server={server} draft={draft} setDraft={setDraft} goto={setPage} stats={{ emoji: 0, invites: inviteCount, members: members.length, bans: bans.length }} />}
      {page === "roles" && <RolesPage draft={draft} setDraft={setDraft} members={members} savedRoleIds={roles.map((role) => role.id)} />}
      {page === "channels" && <ChannelsPage channels={channels} onEditChannel={onEditChannel} onCreateChannel={onCreateChannel} onDeleteChannel={onDeleteChannel} />}
      {page === "emoji" && (
        <Page title="Emoji">
          <EmptyState icon={Smile} title="Chưa có emoji tùy chỉnh" description="Emoji do server tải lên sẽ hiện ở đây." />
        </Page>
      )}
      {page === "invites" && <InvitesPage serverId={server.id} />}
      {page === "members" && <MembersPage members={members} roles={draft.roles} />}
      {page === "bans" && <BansPage bans={bans} onUnban={onUnban} />}
      {page === "delete" && <DeletePage server={server} onDelete={onDeleteServer} />}
    </SettingsShell>
  );
}
