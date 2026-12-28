import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Briefcase,
  Check,
  Copy,
  Gamepad2,
  Globe,
  Hash,
  ImagePlus,
  Lock,
  Palette,
  PartyPopper,
  Plus,
  Sparkles,
  Trash2,
  Users,
  Volume2,
  X,
  ChevronRight,
  LogIn,
} from "lucide-react";
import { useOverlay } from "../../../overlays/OverlayProvider";
import {
  DESCRIPTION_MAX, inviteCode, MAX_CHANNELS, NAME_MAX, PURPOSE_DEFAULTS, SERVER_ACCENTS, SERVER_TEMPLATES, slugifyChannelName,
} from "../../../data/servers";
import Avatar from "../../common/Avatar";
import EmptyState from "../../common/EmptyState";
import { Card, Field, Segmented, ToggleRow } from "../../settings/parts";
import Modal from "../Modal";
import "./wizard.css";

const TEMPLATE_ICONS = { sparkles: Sparkles, users: Users, book: BookOpen, gamepad: Gamepad2, party: PartyPopper, briefcase: Briefcase, palette: Palette };
const MAX_ICON_BYTES = 2 * 1024 * 1024;
const NOTIFICATION_LABEL = { all: "Tất cả tin nhắn", mentions: "Chỉ khi được nhắc" };

const STEPS = [
  { id: "template", label: "Chọn mẫu", title: "Bạn muốn tạo server kiểu nào?", hint: "Mẫu chỉ là điểm xuất phát. Mọi thứ đều đổi được ở các bước sau." },
  { id: "customize", label: "Tùy chỉnh", title: "Cho server một diện mạo riêng", hint: "Tên, ảnh biểu tượng và màu nhấn sẽ hiện ở thanh server bên trái." },
  { id: "channels", label: "Kênh", title: "Sắp xếp các kênh", hint: "Thêm, đổi tên, đổi loại hoặc đổi thứ tự kênh trước khi tạo." },
  { id: "privacy", label: "Quyền riêng tư", title: "Ai được vào và vào như thế nào?", hint: "Có thể thay đổi sau trong Cài đặt server." },
  { id: "invite", label: "Mời bạn bè", title: "Rủ bạn bè vào cùng", hint: "Bạn có thể bỏ qua và mời sau bằng nút “Mời mọi người”." },
  { id: "review", label: "Xem lại", title: "Xem lại trước khi tạo", hint: "Kiểm tra nhanh các lựa chọn của bạn." },
];

let keyCounter = 0;
const uid = () => `wk-${++keyCounter}`;
const toDraftChannels = (channels) => channels.map((channel) => ({ key: uid(), name: channel.name, kind: channel.kind, topic: channel.topic }));
const finalName = (channel) => (channel.kind === "text" ? slugifyChannelName(channel.name) : channel.name.trim().slice(0, 40));

function initialDraft() {
  const template = SERVER_TEMPLATES[1];
  return {
    templateId: template.id,
    name: "",
    description: "",
    iconUrl: null,
    accent: template.accent,
    channels: toDraftChannels(template.channels),
    purpose: "friends",
    ...PURPOSE_DEFAULTS.friends,
    welcome: true,
    invited: [],
  };
}

// What the server will look like in the list: banner colour, icon, name, one-line description
function ServerPreview({ draft, ownerName }) {
  const name = draft.name.trim() || `Server của ${ownerName}`;
  return (
    <div className="wpreview" aria-label="Xem trước server">
      <div className="wpreview__banner" style={{ background: draft.accent }} />
      <div className="wpreview__icon" style={draft.iconUrl ? undefined : { background: draft.accent }}>
        {draft.iconUrl ? <img src={draft.iconUrl} alt="" /> : name[0].toUpperCase()}
      </div>
      <p className="wpreview__name" data-placeholder={!draft.name.trim() || undefined}>{name}</p>
      <p className="wpreview__desc">{draft.description.trim() || "Chưa có mô tả."}</p>
      <p className="wpreview__meta">1 thành viên · {draft.channels.length} kênh</p>
    </div>
  );
}

export default function CreateServerWizard({ ownerName, friends, onClose, onCreate, onSwitchToJoin }) {
  const { toast } = useOverlay();
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const [draft, setDraft] = useState(initialDraft);
  const [accentTouched, setAccentTouched] = useState(false);
  const [errors, setErrors] = useState({});
  const [iconError, setIconError] = useState("");
  const bodyRef = useRef(null);
  const fileRef = useRef(null);
  const linkSeed = useRef(Date.now().toString(36)).current;

  const set = (patch) => {
    setDraft((current) => ({ ...current, ...patch }));
    setErrors({});
  };

  useEffect(() => {
    bodyRef.current?.querySelector("[data-autofocus]")?.focus();
  }, [step]);

  const textCount = draft.channels.filter((channel) => channel.kind === "text").length;

  const validate = (id) => {
    const found = {};
    if (id === "customize") {
      const length = draft.name.trim().length;
      if (length < 2 || length > NAME_MAX) found.name = `Tên server cần từ 2 đến ${NAME_MAX} ký tự.`;
    }
    if (id === "channels") {
      const seen = new Set();
      const rows = {};
      draft.channels.forEach((channel) => {
        const name = finalName(channel);
        if (!name) rows[channel.key] = "Hãy nhập tên kênh.";
        else if (seen.has(name.toLowerCase())) rows[channel.key] = "Tên kênh bị trùng.";
        seen.add(name.toLowerCase());
      });
      if (Object.keys(rows).length) found.rows = rows;
      if (textCount === 0) found.general = "Server cần ít nhất một kênh chat.";
    }
    return found;
  };

  const goto = (index) => {
    if (index > step) {
      const found = validate(STEPS[step].id);
      if (Object.keys(found).length) return setErrors(found);
    }
    setErrors({});
    setStep(index);
  };

  const next = () => {
    const found = validate(STEPS[step].id);
    if (Object.keys(found).length) return setErrors(found);

    if (STEPS[step].id === "channels") {
      // Show the names the way they will be created (text channels become slugs)
      setDraft((current) => ({ ...current, channels: current.channels.map((channel) => ({ ...channel, name: finalName(channel) })) }));
    }
    if (step === STEPS.length - 1) {
      onCreate({
        name: draft.name.trim(),
        description: draft.description.trim(),
        iconUrl: draft.iconUrl,
        accent: draft.accent,
        templateId: draft.templateId,
        channels: draft.channels.map((channel) => ({ name: finalName(channel), kind: channel.kind, topic: channel.topic })),
        privacy: draft.privacy,
        requireVerified: draft.requireVerified,
        defaultNotifications: draft.defaultNotifications,
        welcome: draft.welcome,
        invited: draft.invited,
      });
      return;
    }
    setErrors({});
    setStep(step + 1);
    setReached((value) => Math.max(value, step + 1));
  };

  // ----- step 1: template -----
  const pickTemplate = (template) =>
    setDraft((current) => ({
      ...current,
      templateId: template.id,
      channels: toDraftChannels(template.channels),
      accent: accentTouched ? current.accent : template.accent,
    }));

  // ----- step 2: customize -----
  const handleFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return setIconError("Hãy chọn một tệp ảnh.");
    if (file.size > MAX_ICON_BYTES) return setIconError("Ảnh tối đa 2 MB.");
    setIconError("");
    const reader = new FileReader();
    reader.onload = () => set({ iconUrl: reader.result });
    reader.readAsDataURL(file);
  };

  // ----- step 3: channels -----
  const updateChannel = (key, patch) => set({ channels: draft.channels.map((channel) => (channel.key === key ? { ...channel, ...patch } : channel)) });
  const moveChannel = (index, delta) => {
    const list = [...draft.channels];
    [list[index], list[index + delta]] = [list[index + delta], list[index]];
    set({ channels: list });
  };
  const addChannel = (kind) =>
    set({ channels: [...draft.channels, { key: uid(), name: kind === "text" ? "kênh-mới" : "Phòng mới", kind }] });

  // ----- step 4: privacy -----
  const pickPurpose = (purpose) => set({ purpose, ...PURPOSE_DEFAULTS[purpose] });

  // ----- step 5: invite -----
  const link = `cozychatter.gg/${inviteCode(`${linkSeed}:${draft.name}`)}`;
  const toggleInvited = (id) => set({ invited: draft.invited.includes(id) ? draft.invited.filter((item) => item !== id) : [...draft.invited, id] });
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`https://${link}`);
      toast("Đã sao chép liên kết mời");
    } catch {
      toast("Không thể sao chép tự động.", { tone: "info" });
    }
  };

  const template = SERVER_TEMPLATES.find((item) => item.id === draft.templateId);
  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;
  const chatCount = textCount;
  const voiceCount = draft.channels.length - textCount;

  const review = useMemo(
    () => [
      ["Mẫu", template.label, 0],
      ["Kênh", `${chatCount} kênh chat, ${voiceCount} kênh thoại`, 2],
      ["Ai được vào", draft.privacy === "public" ? "Công khai: ai có link cũng vào được" : "Chỉ người được mời", 3],
      ["Xác minh email", draft.requireVerified ? "Bắt buộc" : "Không yêu cầu", 3],
      ["Thông báo mặc định", NOTIFICATION_LABEL[draft.defaultNotifications], 3],
      ["Tin chào mừng", draft.welcome ? "Gửi ở kênh chat đầu tiên" : "Không gửi", 3],
      ["Mời bạn bè", draft.invited.length ? `${draft.invited.length} người` : "Chưa mời ai", 4],
    ],
    [template, chatCount, voiceCount, draft.privacy, draft.requireVerified, draft.defaultNotifications, draft.welcome, draft.invited],
  );

  return (
    <Modal label="Tạo máy chủ mới" width="min(880px, calc(100vw - 48px))" showClose={false} className="wizard" onClose={onClose}>
      <aside className="wizard__steps">
        <h2>Tạo máy chủ mới</h2>
        <ol aria-label="Các bước">
          {STEPS.map((item, index) => (
            <li key={item.id}>
              <button
                type="button"
                className="wizard__step"
                aria-current={index === step ? "step" : undefined}
                data-done={index < step || undefined}
                disabled={index > reached}
                onClick={() => goto(index)}
              >
                <span className="wizard__num">{index < step ? <Check size={12} strokeWidth={3} /> : index + 1}</span>
                <span>{item.label}</span>
              </button>
            </li>
          ))}
        </ol>
      </aside>

      <form className="wizard__main" noValidate onSubmit={(event) => { event.preventDefault(); next(); }}>
        <header className="wizard__head">
          <div>
            <h3>{current.title}</h3>
            <p>{current.hint}</p>
          </div>
          <button className="modal__close" type="button" aria-label="Đóng" onClick={onClose}><X size={20} strokeWidth={1.6} /></button>
        </header>

        <div className="wizard__body" ref={bodyRef}>
          {current.id === "template" && (
            <>
              <button className="wjoin-btn" type="button" onClick={onSwitchToJoin}>
                <LogIn size={18} strokeWidth={1.8} />
                <span>
                  <strong>Tham gia một server</strong>
                  <small>Đã có mã mời từ bạn bè? Bấm vào đây</small>
                </span>
                <ChevronRight size={18} strokeWidth={1.8} />
              </button>
              <div className="wtemplates" role="radiogroup" aria-label="Mẫu server">
                {SERVER_TEMPLATES.map((item) => {
                  const Icon = TEMPLATE_ICONS[item.icon];
                  const selected = item.id === draft.templateId;
                  return (
                    <button key={item.id} className="wtemplate" type="button" role="radio" aria-checked={selected} data-autofocus={selected || undefined} onClick={() => pickTemplate(item)}>
                      <span className="wtemplate__icon" style={{ background: item.accent }}><Icon size={18} strokeWidth={1.8} /></span>
                      <span className="wtemplate__text">
                        <span className="wtemplate__name">{item.label}</span>
                        <span className="wtemplate__desc">{item.description}</span>
                        <span className="wtemplate__chips" aria-hidden="true">
                          {item.channels.slice(0, 4).map((channel) => (
                            <i key={channel.name}>{channel.kind === "voice" ? <Volume2 size={10} /> : <Hash size={10} />}{channel.name}</i>
                          ))}
                          {item.channels.length > 4 && <i data-more>+{item.channels.length - 4}</i>}
                        </span>
                      </span>
                      {selected && <Check className="wtemplate__check" size={16} strokeWidth={2} aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {current.id === "customize" && (
            <div className="wcustom">
              <div className="wcustom__fields">
                <div className="wicon-row">
                  <button className="wicon" type="button" aria-label={draft.iconUrl ? "Đổi ảnh server" : "Tải ảnh server"} onClick={() => fileRef.current?.click()}>
                    {draft.iconUrl ? <img src={draft.iconUrl} alt="" /> : <span style={{ background: draft.accent }}>{(draft.name.trim()[0] ?? ownerName[0]).toUpperCase()}</span>}
                    <i className="wicon__badge"><ImagePlus size={12} strokeWidth={2} /></i>
                  </button>
                  <input ref={fileRef} type="file" accept="image/*" hidden onChange={handleFile} />
                  <div>
                    <p className="srow__title">Ảnh biểu tượng</p>
                    <p className="ui-hint">PNG hoặc JPG, tối đa 2 MB. Không có ảnh thì dùng chữ cái đầu.</p>
                    {draft.iconUrl && <button className="wlink" type="button" onClick={() => set({ iconUrl: null })}>Gỡ ảnh</button>}
                    {iconError && <p className="ui-error" role="alert">{iconError}</p>}
                  </div>
                </div>

                <Field label="Tên server" htmlFor="wizard-name" hint={`${draft.name.length}/${NAME_MAX}`}>
                  <input id="wizard-name" className="ui-input" data-autofocus maxLength={NAME_MAX} placeholder={`Server của ${ownerName}`} value={draft.name} aria-invalid={Boolean(errors.name)} onChange={(event) => set({ name: event.target.value })} />
                  {errors.name && <p className="ui-error" role="alert">{errors.name}</p>}
                  {!draft.name && <button className="wlink" type="button" onClick={() => set({ name: `Server của ${ownerName}` })}>Dùng “Server của {ownerName}”</button>}
                </Field>

                <Field label="Mô tả ngắn" htmlFor="wizard-desc" hint={`${draft.description.length}/${DESCRIPTION_MAX}`}>
                  <textarea id="wizard-desc" className="ui-input wdesc" rows={3} maxLength={DESCRIPTION_MAX} placeholder="Server này dành cho ai và để làm gì?" value={draft.description} onChange={(event) => set({ description: event.target.value })} />
                </Field>

                <Field label="Màu của server">
                  <div className="swatches" role="radiogroup" aria-label="Màu của server">
                    {SERVER_ACCENTS.map((color) => (
                      <button key={color} className="swatch" type="button" role="radio" aria-checked={draft.accent === color} aria-label={color} style={{ background: color }} onClick={() => { setAccentTouched(true); set({ accent: color }); }}>
                        {draft.accent === color && <Check size={12} strokeWidth={3} />}
                      </button>
                    ))}
                  </div>
                </Field>
              </div>
              <ServerPreview draft={draft} ownerName={ownerName} />
            </div>
          )}

          {current.id === "channels" && (
            <div className="wchannels">
              <ul className="wchannels__list">
                {draft.channels.map((channel, index) => {
                  const rowError = errors.rows?.[channel.key];
                  const lastText = channel.kind === "text" && textCount === 1;
                  return (
                    <li key={channel.key} className="wchannel">
                      <span className="wchannel__move">
                        <button type="button" aria-label="Đưa lên" disabled={index === 0} onClick={() => moveChannel(index, -1)}><ArrowUp size={12} strokeWidth={2} /></button>
                        <button type="button" aria-label="Đưa xuống" disabled={index === draft.channels.length - 1} onClick={() => moveChannel(index, 1)}><ArrowDown size={12} strokeWidth={2} /></button>
                      </span>
                      <button
                        className="wchannel__kind"
                        type="button"
                        aria-label={channel.kind === "text" ? "Kênh chat, bấm để đổi thành kênh thoại" : "Kênh thoại, bấm để đổi thành kênh chat"}
                        disabled={lastText}
                        onClick={() => updateChannel(channel.key, { kind: channel.kind === "text" ? "voice" : "text" })}
                      >
                        {channel.kind === "text" ? <Hash size={16} strokeWidth={1.8} /> : <Volume2 size={16} strokeWidth={1.8} />}
                      </button>
                      <input
                        className="ui-input wchannel__name"
                        aria-label={`Tên kênh ${index + 1}`}
                        aria-invalid={Boolean(rowError)}
                        maxLength={40}
                        value={channel.name}
                        data-autofocus={index === 0 || undefined}
                        onChange={(event) => updateChannel(channel.key, { name: event.target.value })}
                        onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
                      />
                      <button className="wchannel__del" type="button" aria-label={`Xóa kênh ${channel.name || index + 1}`} disabled={lastText} title={lastText ? "Cần ít nhất một kênh chat" : undefined} onClick={() => set({ channels: draft.channels.filter((item) => item.key !== channel.key) })}>
                        <Trash2 size={14} strokeWidth={1.8} />
                      </button>
                      {rowError && <p className="ui-error wchannel__error" role="alert">{rowError}</p>}
                    </li>
                  );
                })}
              </ul>
              {errors.general && <p className="ui-error" role="alert">{errors.general}</p>}
              <div className="srow-actions">
                <button className="ui-btn ui-btn--secondary sbtn-small" type="button" disabled={draft.channels.length >= MAX_CHANNELS} onClick={() => addChannel("text")}><Plus size={14} strokeWidth={2} /> Kênh chat</button>
                <button className="ui-btn ui-btn--secondary sbtn-small" type="button" disabled={draft.channels.length >= MAX_CHANNELS} onClick={() => addChannel("voice")}><Plus size={14} strokeWidth={2} /> Kênh thoại</button>
              </div>
              <p className="ui-hint">{draft.channels.length}/{MAX_CHANNELS} kênh. Kênh chat được đặt tên viết thường, nối bằng dấu gạch ngang.</p>
            </div>
          )}

          {current.id === "privacy" && (
            <div className="wprivacy">
              <p className="wlabel">Server này dành cho ai?</p>
              <div className="wradios" role="radiogroup" aria-label="Mục đích của server">
                <button className="ui-option" type="button" role="radio" aria-checked={draft.purpose === "friends"} data-autofocus={draft.purpose === "friends" || undefined} onClick={() => pickPurpose("friends")}>
                  <Users size={18} strokeWidth={1.7} /><span><b>Tôi và bạn bè</b><small>Nhóm nhỏ, mời trực tiếp.</small></span>
                </button>
                <button className="ui-option" type="button" role="radio" aria-checked={draft.purpose === "community"} data-autofocus={draft.purpose === "community" || undefined} onClick={() => pickPurpose("community")}>
                  <Globe size={18} strokeWidth={1.7} /><span><b>Một cộng đồng</b><small>Nhiều người, có cả người lạ.</small></span>
                </button>
              </div>

              <p className="wlabel">Ai có thể tham gia?</p>
              <div className="wradios" role="radiogroup" aria-label="Quyền tham gia">
                <button className="ui-option" type="button" role="radio" aria-checked={draft.privacy === "invite"} onClick={() => set({ privacy: "invite" })}>
                  <Lock size={18} strokeWidth={1.7} /><span><b>Chỉ người được mời</b><small>Cần link do bạn tạo.</small></span>
                </button>
                <button className="ui-option" type="button" role="radio" aria-checked={draft.privacy === "public"} onClick={() => set({ privacy: "public" })}>
                  <Globe size={18} strokeWidth={1.7} /><span><b>Công khai</b><small>Ai có link cũng vào được.</small></span>
                </button>
              </div>

              <Card>
                <ToggleRow title="Yêu cầu xác minh email" description="Thành viên mới phải xác minh email trước khi nhắn tin." checked={draft.requireVerified} onChange={(requireVerified) => set({ requireVerified })} />
                <div className="srow">
                  <div className="srow__text">
                    <p className="srow__title">Thông báo mặc định cho thành viên mới</p>
                    <p className="srow__desc">Mỗi người vẫn tự đổi được cho riêng mình.</p>
                  </div>
                  <Segmented label="Thông báo mặc định" options={["all", "mentions"]} value={draft.defaultNotifications} onChange={(defaultNotifications) => set({ defaultNotifications })} format={(value) => NOTIFICATION_LABEL[value]} />
                </div>
                <ToggleRow title="Gửi tin chào mừng" description="Đăng một lời chào ở kênh chat đầu tiên khi server được tạo." checked={draft.welcome} onChange={(welcome) => set({ welcome })} />
              </Card>
            </div>
          )}

          {current.id === "invite" && (
            <div className="winvite">
              <Field label="Liên kết mời" htmlFor="wizard-link" hint="Liên kết hoạt động sau khi server được tạo.">
                <div className="invite-link">
                  <input id="wizard-link" className="invite-link__input" readOnly value={link} onFocus={(event) => event.target.select()} />
                  <button className="ui-btn ui-btn--secondary invite-link__button" type="button" onClick={copyLink}><Copy size={14} strokeWidth={1.8} /> Sao chép</button>
                </div>
              </Field>

              <div className="winvite__head">
                <p className="wlabel">Mời từ danh sách bạn bè</p>
                {friends.length > 0 && (
                  <button className="wlink" type="button" onClick={() => set({ invited: draft.invited.length === friends.length ? [] : friends.map((friend) => friend.id) })}>
                    {draft.invited.length === friends.length ? "Bỏ chọn tất cả" : "Chọn tất cả"}
                  </button>
                )}
              </div>
              {friends.length === 0 ? (
                <EmptyState icon={Users} title="Chưa có bạn bè để mời" description="Kết bạn trước, hoặc gửi liên kết ở trên." />
              ) : (
                <ul className="winvite__list" aria-label="Bạn bè">
                  {friends.map((friend) => (
                    <li key={friend.id}>
                      <label className="wfriend">
                        <Avatar user={friend} size={32} />
                        <span className="wfriend__name">{friend.name}</span>
                        <input type="checkbox" checked={draft.invited.includes(friend.id)} onChange={() => toggleInvited(friend.id)} />
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {current.id === "review" && (
            <div className="wcustom">
              <dl className="wreview">
                {review.map(([label, value, target]) => (
                  <div className="wreview__row" key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                    <button className="wlink" type="button" onClick={() => goto(target)}>Sửa</button>
                  </div>
                ))}
              </dl>
              <ServerPreview draft={draft} ownerName={ownerName} />
            </div>
          )}
        </div>

        <footer className="wizard__foot">
          <button className="ui-btn ui-btn--ghost" type="button" onClick={onClose}>Hủy</button>
          <span className="wizard__spacer" />
          {step > 0 && <button className="ui-btn ui-btn--secondary" type="button" onClick={() => goto(step - 1)}>Quay lại</button>}
          <button className="ui-btn ui-btn--primary" type="submit">{isLast ? "Tạo máy chủ" : "Tiếp tục"}</button>
        </footer>
      </form>
    </Modal>
  );
}
