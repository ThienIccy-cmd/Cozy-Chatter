import { useRef, useState } from "react";
import { BookOpen, Check, ImagePlus, Users } from "lucide-react";
import { parseInviteCode, SERVER_TEMPLATES } from "../../data/servers";
import Modal from "./Modal";

const TEMPLATE_ICONS = { community: Users, study: BookOpen };
const MAX_ICON_BYTES = 2 * 1024 * 1024;

export default function CreateServerModal({ onClose, onCreate, onJoin }) {
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState("");
  const [templateId, setTemplateId] = useState(SERVER_TEMPLATES[0].id);
  const [icon, setIcon] = useState(null); // data URL
  const [iconError, setIconError] = useState("");
  const [link, setLink] = useState("");
  const [linkError, setLinkError] = useState("");
  const fileRef = useRef(null);

  const handleFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // allow picking the same file again
    if (!file) return;

    if (!file.type.startsWith("image/")) return setIconError("Hãy chọn một tệp ảnh.");
    if (file.size > MAX_ICON_BYTES) return setIconError("Ảnh tối đa 2 MB.");

    setIconError("");
    const reader = new FileReader();
    reader.onload = () => setIcon(reader.result);
    reader.readAsDataURL(file);
  };

  const submit = (event) => {
    event.preventDefault();
    if (name.trim().length < 2) {
      setNameError("Tên server cần ít nhất 2 ký tự.");
      return;
    }
    onCreate({ name: name.trim(), templateId, iconUrl: icon });
  };

  const join = () => {
    const code = parseInviteCode(link);
    if (!code) {
      setLinkError("Link mời không hợp lệ hoặc đã hết hạn.");
      return;
    }
    onJoin(code);
  };

  return (
    <Modal title="Tạo máy chủ mới" width={420} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <p className="modal__lead">Máy chủ là nơi bạn và bạn bè của mình tụ tập.</p>

        <div className="server-icon">
          <button
            className="server-icon__button"
            type="button"
            aria-label={icon ? "Đổi ảnh server" : "Tải ảnh server"}
            onClick={() => fileRef.current?.click()}
          >
            {icon ? (
              <img src={icon} alt="" />
            ) : (
              <>
                <ImagePlus size={24} strokeWidth={1.5} />
                <span>Tải ảnh</span>
              </>
            )}
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={handleFile} />
          {iconError && <p className="ui-error" role="alert">{iconError}</p>}
        </div>

        <div className="ui-field">
          <label className="ui-label" htmlFor="server-name">Tên server</label>
          <input
            id="server-name"
            className="ui-input"
            type="text"
            placeholder="Server của tôi"
            maxLength={40}
            value={name}
            data-autofocus
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? "server-name-error" : undefined}
            onChange={(event) => {
              setName(event.target.value);
              setNameError("");
            }}
          />
          {nameError && <p className="ui-error" id="server-name-error" role="alert">{nameError}</p>}
        </div>

        <div className="ui-field server-templates" role="radiogroup" aria-label="Chọn mẫu">
          <span className="ui-label">Chọn mẫu</span>
          {SERVER_TEMPLATES.map((template) => {
            const Icon = TEMPLATE_ICONS[template.id];
            const selected = template.id === templateId;
            return (
              <button
                key={template.id}
                className="ui-option"
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setTemplateId(template.id)}
              >
                <span className="server-templates__icon">
                  <Icon size={16} strokeWidth={1.7} />
                </span>
                <span className="server-templates__text">
                  <span className="server-templates__name">{template.label}</span>
                  <span className="server-templates__desc">{template.description}</span>
                </span>
                {selected && <Check size={16} strokeWidth={2} aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        <hr className="ui-rule server-divider" />

        <div className="ui-field">
          <label className="ui-label ui-label--plain" htmlFor="invite-link">Hoặc tham gia bằng link mời</label>
          <div className="server-join">
            <input
              id="invite-link"
              className="ui-input"
              type="text"
              placeholder="https://cozychatter.gg/..."
              value={link}
              aria-invalid={Boolean(linkError)}
              onChange={(event) => {
                setLink(event.target.value);
                setLinkError("");
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  join();
                }
              }}
            />
            <button className="ui-btn ui-btn--secondary server-join__button" type="button" onClick={join}>
              Tham gia
            </button>
          </div>
          {linkError && <p className="ui-error" role="alert">{linkError}</p>}
        </div>

        <div className="modal__actions">
          <button className="ui-btn ui-btn--ghost" type="button" onClick={onClose}>Hủy</button>
          <button className="ui-btn ui-btn--primary" type="submit">Tạo máy chủ</button>
        </div>
      </form>
    </Modal>
  );
}
