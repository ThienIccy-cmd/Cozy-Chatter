import { useState } from "react";
import { Hash, Lock, Settings2, ShieldCheck, Trash2, Volume2 } from "lucide-react";
import { useOverlay } from "../../overlays/OverlayProvider";
import { slugifyChannelName } from "../../data/servers";
import { Card, DangerZone, Field, Page, SettingsShell, ToggleRow, Group } from "./parts";
import { ChannelStylePicker } from "../common/ChannelStyle";

const TOPIC_MAX = 120;

export default function ChannelSettings({ channel, roles, existingNames, onSave, onDelete, onClose }) {
  const { toast } = useOverlay();
  const isText = channel.kind === "text";
  const [page, setPage] = useState("general");
  const saved = {
    name: channel.name,
    topic: channel.topic ?? "",
    private: Boolean(channel.private),
    nsfw: Boolean(channel.nsfw),
    icon: channel.icon ?? "",
    color: channel.color ?? "",
    allowedRoles: channel.allowedRoles ?? [],
  };
  const [draft, setDraft] = useState(saved);
  const [error, setError] = useState("");
  const [typed, setTyped] = useState("");
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  const save = () => {
    const name = isText ? slugifyChannelName(draft.name) : draft.name.trim().slice(0, 40);
    if (!name) {
      setPage("general");
      return setError("Hãy nhập tên channel.");
    }
    if (existingNames.some((other) => other.toLowerCase() === name.toLowerCase() && other !== channel.name)) {
      setPage("general");
      return setError("Đã có channel trùng tên này.");
    }
    onSave({
      name,
      topic: draft.topic.trim(),
      private: draft.private,
      nsfw: draft.nsfw === saved.nsfw ? undefined : draft.nsfw,
      allowedRoles: draft.allowedRoles,
      icon: draft.icon === saved.icon ? undefined : draft.icon,
      color: draft.color === saved.color ? undefined : draft.color,
    });
    setDraft({ ...draft, name, topic: draft.topic.trim() });
    toast("Đã lưu thay đổi");
  };

  const toggleRole = (id) =>
    setDraft({
      ...draft,
      allowedRoles: draft.allowedRoles.includes(id) ? draft.allowedRoles.filter((role) => role !== id) : [...draft.allowedRoles, id],
    });

  const HeadingIcon = channel.kind === "voice" ? Volume2 : channel.private ? Lock : Hash;
  const nav = [
    {
      heading: `${isText ? "# " : ""}${channel.name}`,
      items: [
        { id: "general", label: "Tổng quan", icon: Settings2 },
        { id: "roles", label: "Quyền theo vai trò", icon: ShieldCheck },
      ],
    },
    { items: [{ id: "delete", label: "Xóa channel", icon: Trash2, danger: true }] },
  ];

  return (
    <SettingsShell label={`Cài đặt channel ${channel.name}`} nav={nav} active={page} onSelect={setPage} onClose={onClose} dirty={dirty} onSave={save} onReset={() => { setDraft(saved); setError(""); }}>
      {page === "general" && (
        <Page title="Cài đặt channel">
          <Field label="Tên channel" htmlFor="channel-name-input">
            <div className="ui-input-wrap">
              {isText ? <span className="ui-input-prefix">#</span> : <HeadingIcon size={16} strokeWidth={1.6} />}
              <input
                id="channel-name-input"
                className="ui-input sinput"
                {...(isText ? { "data-prefix": "" } : { "data-icon": "" })}
                maxLength={40}
                aria-invalid={Boolean(error)}
                value={draft.name}
                onChange={(event) => { setDraft({ ...draft, name: event.target.value }); setError(""); }}
              />
            </div>
            {error && <p className="ui-error" role="alert">{error}</p>}
          </Field>

          <ChannelStylePicker icon={draft.icon} color={draft.color} onChange={(change) => setDraft({ ...draft, ...change })} />

          {isText && (
            <Field label="Chủ đề / Mô tả (Topic)" htmlFor="channel-topic" hint={`${draft.topic.length}/${TOPIC_MAX}`}>
              <textarea
                id="channel-topic"
                className="ui-input sinput sbio"
                rows={3}
                maxLength={TOPIC_MAX}
                value={draft.topic}
                onChange={(event) => setDraft({ ...draft, topic: event.target.value })}
              />
            </Field>
          )}

          {isText && (
            <Card>
              <ToggleRow
                title="Kênh nhạy cảm (NSFW)"
                description="Thành viên phải xác nhận trước khi xem kênh này"
                checked={draft.nsfw}
                onChange={(on) => setDraft({ ...draft, nsfw: on })}
              />
            </Card>
          )}
        </Page>
      )}

      {page === "roles" && (
        <Page title="Quyền theo vai trò">
          <Group title="Quyền riêng tư">
            <Card>
              <ToggleRow
                title="Channel riêng tư"
                description="Chỉ thành viên và vai trò được chọn mới xem được channel này"
                checked={draft.private}
                onChange={(on) => setDraft({ ...draft, private: on })}
              />
            </Card>
            {draft.private && (
              <Field label="Vai trò được phép xem">
                <div className="schips" role="group" aria-label="Vai trò được phép xem">
                  {roles.map((role) => (
                    <button key={role.id} className="schip" type="button" aria-pressed={draft.allowedRoles.includes(role.id)} onClick={() => toggleRole(role.id)}>
                      {role.name}
                    </button>
                  ))}
                </div>
              </Field>
            )}
          </Group>
        </Page>
      )}

      {page === "delete" && (
        <Page title="Xóa channel">
          <DangerZone title="Xóa vĩnh viễn channel này" description={`Toàn bộ tin nhắn trong “${channel.name}” sẽ biến mất và không thể khôi phục.`}>
            <Field label={`Nhập tên channel (${channel.name}) để xác nhận`} htmlFor="channel-delete-confirm">
              <input id="channel-delete-confirm" className="ui-input sinput" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
            </Field>
            <button className="ui-btn ui-btn--danger sbtn-small" type="button" disabled={typed.trim() !== channel.name} onClick={onDelete}>Xóa channel</button>
          </DangerZone>
        </Page>
      )}
    </SettingsShell>
  );
}
