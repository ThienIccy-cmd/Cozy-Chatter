import { useEffect, useState } from "react";
import { requireSupabase } from "../../lib/supabase";
import { Check, ChevronDown, Copy } from "lucide-react";
import { useOverlay } from "../../overlays/OverlayProvider";
import { INVITE_EXPIRY } from "../../data/servers";
import Modal from "./Modal";

export default function InviteModal({ server, onClose }) {
  const { toast } = useOverlay();
  const [expiry, setExpiry] = useState("7d");
  const [copied, setCopied] = useState(false);

  const [link, setLink] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    setLink("");
    setError("");
    requireSupabase().rpc("create_invite", { server: server.id, lifetime: expiry }).then((result) => {
      if (!current) return;
      if (result.error) setError(`Không tạo được mã mời: ${result.error.message}`);
      else setLink(result.data);
    });
    return () => { current = false; };
  }, [server.id, expiry]);
  const expiryLabel = INVITE_EXPIRY.find((option) => option.id === expiry).label;
  const hint = expiry === "never" ? "Mã này sẽ không hết hạn." : `Mã hết hạn sau ${expiryLabel.toLowerCase()}.`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast("Đã sao chép mã mời");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Không thể sao chép tự động. Hãy chọn liên kết và sao chép thủ công.", { tone: "info" });
    }
  };

  return (
    <Modal title="Mời bạn bè vào server" onClose={onClose}>
      <p className="modal__lead">Gửi mã này cho bạn bè. Họ chọn "Tham gia một server" rồi dán vào.</p>

      <div className="invite-link">
        <input
          className="invite-link__input"
          type="text"
          readOnly
          value={link}
          aria-label="Mã mời"
          placeholder="Đang tạo mã…"
          onFocus={(event) => event.target.select()}
        />
        <button className="ui-btn ui-btn--primary invite-link__button" type="button" data-autofocus disabled={!link} onClick={copy}>
          {copied ? <Check size={14} strokeWidth={2} /> : <Copy size={14} strokeWidth={1.8} />}
          {copied ? "Đã chép" : "Sao chép"}
        </button>
      </div>

      <div className="ui-field invite-expiry">
        <label className="ui-label ui-label--plain" htmlFor="invite-expiry">Thời hạn mã</label>
        <div className="ui-input-wrap">
          <select
            id="invite-expiry"
            className="ui-input invite-expiry__select"
            value={expiry}
            onChange={(event) => setExpiry(event.target.value)}
          >
            {INVITE_EXPIRY.map((option) => (
              <option key={option.id} value={option.id}>{option.label}</option>
            ))}
          </select>
          <ChevronDown className="invite-expiry__chevron" size={16} strokeWidth={1.7} />
        </div>
      </div>

      {error && <p className="ui-error" role="alert">{error}</p>}
      <p className="ui-hint invite-hint">{hint}</p>
    </Modal>
  );
}
