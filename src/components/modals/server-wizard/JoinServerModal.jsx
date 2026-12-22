import { useMemo, useState } from "react";
import { Users } from "lucide-react";
import { invitePreview, knownInviteCodes, parseInviteCode } from "../../../data/servers";
import Modal from "../Modal";
import "./wizard.css";

// Paste an invite link, see which server it leads to, then join.
// With no backend the "server" behind a link is made up from the code (see invitePreview).
export default function JoinServerModal({ servers, onClose, onJoin, onOpenExisting, onSwitchToCreate }) {
  const [link, setLink] = useState("");
  const [touched, setTouched] = useState(false);

  const code = parseInviteCode(link);
  const preview = useMemo(() => (code ? invitePreview(code) : null), [code]);
  const existing = code ? servers.find((server) => knownInviteCodes(server.id).includes(code)) : null;
  const showError = touched && link.trim() && !code;

  const submit = (event) => {
    event.preventDefault();
    setTouched(true);
    if (!code) return;
    if (existing) onOpenExisting(existing);
    else onJoin(preview);
  };

  return (
    <Modal title="Tham gia một server" width={440} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <p className="modal__lead">Dán link mời mà bạn bè gửi để vào server của họ.</p>

        <div className="ui-field">
          <label className="ui-label" htmlFor="join-link">Link mời</label>
          <input
            id="join-link"
            className="ui-input"
            data-autofocus
            placeholder="https://cozychatter.gg/abc-def-ghi"
            value={link}
            aria-invalid={Boolean(showError)}
            onBlur={() => setTouched(true)}
            onChange={(event) => setLink(event.target.value)}
          />
          {showError && <p className="ui-error" role="alert">Link mời không hợp lệ hoặc đã hết hạn.</p>}
        </div>

        {preview && (
          <div className="wjoin" aria-live="polite">
            <span className="wjoin__icon" style={{ background: existing ? undefined : preview.accent }}>
              {(existing?.name ?? preview.name)[0].toUpperCase()}
            </span>
            <div className="wjoin__text">
              <p className="wjoin__name">{existing?.name ?? preview.name}</p>
              <p className="wjoin__desc">{existing ? "Bạn đã ở trong server này." : preview.description}</p>
              {!existing && (
                <p className="wjoin__meta"><Users size={12} strokeWidth={2} /> {preview.members.toLocaleString("vi-VN")} thành viên · {preview.online.toLocaleString("vi-VN")} trực tuyến</p>
              )}
            </div>
          </div>
        )}

        <div className="modal__actions">
          <button className="ui-btn ui-btn--ghost" type="button" onClick={onSwitchToCreate}>Tạo server mới</button>
          <span className="wizard__spacer" />
          <button className="ui-btn ui-btn--primary" type="submit" disabled={!code}>{existing ? "Mở server" : "Tham gia"}</button>
        </div>
      </form>
    </Modal>
  );
}
