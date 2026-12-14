import { useState } from "react";
import { Check, ChevronDown, Copy } from "lucide-react";
import { useOverlay } from "../../overlays/OverlayProvider";
import { INVITE_EXPIRY, inviteCode } from "../../data/servers";
import Modal from "./Modal";

export default function InviteModal({ server, onClose }) {
  const { toast } = useOverlay();
  const [expiry, setExpiry] = useState("7d");
  const [copied, setCopied] = useState(false);

  // A different expiry means a different invite, so the code changes with it
  const link = `cozychatter.gg/${inviteCode(`${server.id}:${expiry}`)}`;
  const expiryLabel = INVITE_EXPIRY.find((option) => option.id === expiry).label;
  const hint = expiry === "never" ? "Liên kết này sẽ không hết hạn." : `Liên kết hết hạn sau ${expiryLabel.toLowerCase()}.`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`https://${link}`);
      setCopied(true);
      toast("Đã sao chép liên kết mời");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Không thể sao chép tự động. Hãy chọn liên kết và sao chép thủ công.", { tone: "info" });
    }
  };

  return (
    <Modal title="Mời bạn bè vào server" onClose={onClose}>
      <p className="modal__lead">Gửi link cho bạn bè để bắt đầu trò chuyện.</p>

      <div className="invite-link">
        <input
          className="invite-link__input"
          type="text"
          readOnly
          value={link}
          aria-label="Liên kết mời"
          onFocus={(event) => event.target.select()}
        />
        <button className="ui-btn ui-btn--primary invite-link__button" type="button" data-autofocus onClick={copy}>
          {copied ? <Check size={14} strokeWidth={2} /> : <Copy size={14} strokeWidth={1.8} />}
          {copied ? "Đã chép" : "Sao chép"}
        </button>
      </div>

      <div className="ui-field invite-expiry">
        <label className="ui-label ui-label--plain" htmlFor="invite-expiry">Thời hạn liên kết</label>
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

      <p className="ui-hint invite-hint">{hint}</p>
    </Modal>
  );
}
