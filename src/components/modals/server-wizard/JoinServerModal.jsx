import { useEffect, useState } from "react";
import { Users } from "lucide-react";
import { requireSupabase } from "../../../lib/supabase";
import Modal from "../Modal";
import "./wizard.css";

// Paste an invite code, see which server it leads to, then join.
export default function JoinServerModal({ servers, onClose, onJoin, onOpenExisting, onSwitchToCreate }) {
  const [link, setLink] = useState("");
  const [preview, setPreview] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  // Accepts the bare code or anything ending in it, such as a full link
  const code = link.trim().match(/([a-z0-9]{3}-[a-z0-9]{3}-[a-z0-9]{3})\/?$/i)?.[1].toLowerCase() ?? null;
  const existing = preview?.joined ? servers.find((server) => server.id === preview.server_id) : null;
  const showError = Boolean(message);

  useEffect(() => {
    let current = true;
    setPreview(null);
    setMessage("");
    if (!code) return undefined;
    requireSupabase().rpc("invite_preview", { invite: code }).then(({ data, error }) => {
      if (!current) return;
      if (error) setMessage(error.message);
      else if (!data?.length) setMessage("Mã mời không đúng hoặc đã hết hạn.");
      else setPreview(data[0]);
    });
    return () => { current = false; };
  }, [code]);

  const submit = async (event) => {
    event.preventDefault();
    if (!code) return setMessage("Mã mời có dạng abc-def-123.");
    if (!preview || busy) return;
    if (existing) return onOpenExisting(existing);
    setBusy(true);
    try {
      await onJoin(code);
    } catch (joinError) {
      setMessage(`Không vào được: ${joinError.message}`);
      setBusy(false);
    }
  };

  return (
    <Modal title="Tham gia một server" width={440} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <p className="modal__lead">Dán mã mời mà bạn bè gửi để vào server của họ.</p>

        <div className="ui-field">
          <label className="ui-label" htmlFor="join-link">Mã mời</label>
          <input
            id="join-link"
            className="ui-input"
            data-autofocus
            placeholder="abc-def-123"
            value={link}
            aria-invalid={Boolean(showError)}
            onChange={(event) => setLink(event.target.value)}
          />
          {showError && <p className="ui-error" role="alert">{message}</p>}
        </div>

        {preview && (
          <div className="wjoin" aria-live="polite">
            <span className="wjoin__icon" style={{ background: preview.accent }}>
              {preview.name[0].toUpperCase()}
            </span>
            <div className="wjoin__text">
              <p className="wjoin__name">{preview.name}</p>
              <p className="wjoin__desc">{existing ? "Bạn đã ở trong server này." : preview.description}</p>
              {!existing && (
                <p className="wjoin__meta"><Users size={12} strokeWidth={2} /> {preview.members.toLocaleString("vi-VN")} thành viên</p>
              )}
            </div>
          </div>
        )}

        <div className="modal__actions">
          <button className="ui-btn ui-btn--ghost" type="button" onClick={onSwitchToCreate}>Tạo server mới</button>
          <span className="wizard__spacer" />
          <button className="ui-btn ui-btn--primary" type="submit" disabled={!preview || busy}>{existing ? "Mở server" : "Tham gia"}</button>
        </div>
      </form>
    </Modal>
  );
}
