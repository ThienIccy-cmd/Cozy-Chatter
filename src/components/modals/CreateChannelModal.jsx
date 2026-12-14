import { useState } from "react";
import { MessageSquareText, Volume2 } from "lucide-react";
import { slugifyChannelName } from "../../data/servers";
import Modal from "./Modal";

const KINDS = [
  { id: "text", label: "Kênh Chat", icon: MessageSquareText },
  { id: "voice", label: "Kênh Thoại", icon: Volume2 },
];

export default function CreateChannelModal({ defaultKind = "text", existingNames, onClose, onCreate }) {
  const [kind, setKind] = useState(defaultKind);
  const [name, setName] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [error, setError] = useState("");

  const submit = (event) => {
    event.preventDefault();
    // Voice rooms keep their spaces and capitals ("Studio Live"); text channels are slugs
    const finalName = kind === "text" ? slugifyChannelName(name) : name.trim().slice(0, 40);

    if (!finalName) return setError("Hãy nhập tên kênh.");
    if (existingNames.some((existing) => existing.toLowerCase() === finalName.toLowerCase())) {
      return setError("Đã có kênh trùng tên này.");
    }
    onCreate({ name: finalName, kind, isPrivate });
  };

  return (
    <Modal title="Tạo kênh mới" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="ui-field channel-kinds" role="radiogroup" aria-label="Loại kênh">
          <span className="ui-label">Loại kênh</span>
          <div className="channel-kinds__row">
            {KINDS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                className="ui-option channel-kinds__card"
                type="button"
                role="radio"
                aria-checked={kind === id}
                onClick={() => setKind(id)}
              >
                <Icon size={24} strokeWidth={1.5} />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="ui-field channel-name">
          <label className="ui-label" htmlFor="channel-name">Tên kênh</label>
          <div className="ui-input-wrap">
            {kind === "text" ? <span className="ui-input-prefix">#</span> : <Volume2 size={16} strokeWidth={1.6} />}
            <input
              id="channel-name"
              className="ui-input"
              type="text"
              placeholder={kind === "text" ? "kênh-mới" : "Phòng mới"}
              maxLength={40}
              value={name}
              data-autofocus
              {...(kind === "text" ? { "data-prefix": "" } : { "data-icon": "" })}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "channel-name-error" : undefined}
              onChange={(event) => {
                setName(event.target.value);
                setError("");
              }}
            />
          </div>
          {error && <p className="ui-error" id="channel-name-error" role="alert">{error}</p>}
        </div>

        <div className="channel-private">
          <div>
            <p className="channel-private__title" id="private-label">Kênh riêng tư</p>
            <p className="ui-hint">Chỉ thành viên được chọn mới xem được.</p>
          </div>
          <button
            className="ui-switch"
            type="button"
            role="switch"
            aria-checked={isPrivate}
            aria-labelledby="private-label"
            onClick={() => setIsPrivate((value) => !value)}
          />
        </div>

        <div className="modal__actions">
          <button className="ui-btn ui-btn--ghost" type="button" onClick={onClose}>Hủy</button>
          <button className="ui-btn ui-btn--primary" type="submit">Tạo kênh</button>
        </div>
      </form>
    </Modal>
  );
}
