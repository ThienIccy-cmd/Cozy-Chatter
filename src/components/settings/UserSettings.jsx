import { useEffect, useRef, useState } from "react";
import { Bell, IdCard, Keyboard, LogOut, Mic, Palette, UserRound } from "lucide-react";
import { useOverlay } from "../../overlays/OverlayProvider";
import {
  autoReduceMotion,
  autoSaver,
  setPreferences,
  UI_SCALE_OPTIONS,
  usePreferences,
} from "../../hooks/usePreferences";
import { playNotificationSound } from "../../utils/sound";
import Avatar from "../common/Avatar";
import { Card, Field, Group, Page, Segmented, SettingsShell, ToggleRow } from "./parts";
import { useGifAutoplay } from "../../hooks/useGifAutoplay";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const MAX_BANNER_BYTES = 2 * 1024 * 1024;
const BIO_MAX = 190;
const APPEARANCE_KEYS = ["theme", "saver", "reduceMotion", "fontSize", "uiScale", "compact"];

// ---------- Account ----------
function EditableRow({ label, value, buttonLabel = "Sửa", children, editing, onEdit, onCancel }) {
  return (
    <div className="srow srow--edit">
      {editing ? (
        children
      ) : (
        <>
          <div className="srow__text">
            <p className="srow__desc">{label}</p>
            <p className="srow__title">{value}</p>
          </div>
          <button className="ui-btn ui-btn--secondary sbtn-small" type="button" onClick={onEdit}>{buttonLabel}</button>
        </>
      )}
      {editing && (
        <button className="ui-btn ui-btn--ghost sbtn-small srow__cancel" type="button" onClick={onCancel}>Hủy</button>
      )}
    </div>
  );
}

function AccountPage({ user, onUpdateProfile }) {
  const { toast } = useOverlay();
  const fileRef = useRef(null);
  const [editing, setEditing] = useState(null); // "name" | "email" | "password" | null
  const [value, setValue] = useState("");
  const [current, setCurrent] = useState("");
  const [error, setError] = useState("");

  const begin = (field, initial = "") => {
    setEditing(field);
    setValue(initial);
    setCurrent("");
    setError("");
  };
  const cancel = () => setEditing(null);

  const handleFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast("Hãy chọn một tệp ảnh.", { tone: "info" });
    if (file.size > MAX_AVATAR_BYTES) return toast("Ảnh tối đa 2 MB.", { tone: "info" });
    const reader = new FileReader();
    reader.onload = () => {
      onUpdateProfile({ avatarUrl: reader.result });
      toast("Đã đổi avatar");
    };
    reader.readAsDataURL(file);
  };

  const save = (event) => {
    event.preventDefault();
    if (editing === "name") {
      const name = value.trim();
      if (name.length < 2 || name.length > 32) return setError("Tên hiển thị cần từ 2 đến 32 ký tự.");
      onUpdateProfile({ name });
      toast("Đã cập nhật tên hiển thị");
    } else if (editing === "email") {
      if (!EMAIL_RE.test(value.trim())) return setError("Hãy nhập email hợp lệ.");
      onUpdateProfile({ email: value.trim() });
      toast("Đã cập nhật email");
    } else {
      // No server to check the old password against yet
      if (!current) return setError("Hãy nhập mật khẩu hiện tại.");
      if (value.length < 8) return setError("Mật khẩu mới cần ít nhất 8 ký tự.");
      toast("Đã đổi mật khẩu");
    }
    setEditing(null);
  };

  const editor = (id, label, props) => (
    <form className="sedit" onSubmit={save} noValidate>
      {editing === "password" && (
        <Field label="Mật khẩu hiện tại" htmlFor="pw-current">
          <input id="pw-current" className="ui-input sinput" type="password" autoComplete="current-password" autoFocus value={current} onChange={(e) => { setCurrent(e.target.value); setError(""); }} />
        </Field>
      )}
      <Field label={label} htmlFor={id}>
        <input id={id} className="ui-input sinput" autoFocus={editing !== "password"} aria-invalid={Boolean(error)} value={value} onChange={(e) => { setValue(e.target.value); setError(""); }} {...props} />
      </Field>
      {error && <p className="ui-error" role="alert">{error}</p>}
      <button className="ui-btn ui-btn--primary sbtn-small" type="submit">Lưu</button>
    </form>
  );

  return (
    <Page title="Tài khoản" description="Quản lý thông tin đăng nhập và ảnh đại diện của bạn.">
      <div className="saccount">
        <Avatar user={user} size={64} status={false} />
        <div className="saccount__text">
          <p className="srow__title">{user.name}</p>
          <p className="srow__desc">{user.email}</p>
        </div>
        <button className="ui-btn ui-btn--secondary sbtn-small" type="button" onClick={() => fileRef.current?.click()}>Đổi avatar</button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={handleFile} />
      </div>

      <Card>
        <EditableRow label="Tên hiển thị" value={user.name} editing={editing === "name"} onEdit={() => begin("name", user.name)} onCancel={cancel}>
          {editor("acc-name", "Tên hiển thị", { type: "text", maxLength: 32 })}
        </EditableRow>
        <EditableRow label="Email" value={user.email} editing={editing === "email"} onEdit={() => begin("email", user.email)} onCancel={cancel}>
          {editor("acc-email", "Email", { type: "email" })}
        </EditableRow>
        <EditableRow label="Mật khẩu" value="••••••••" buttonLabel="Đổi mật khẩu" editing={editing === "password"} onEdit={() => begin("password")} onCancel={cancel}>
          {editor("acc-pw", "Mật khẩu mới", { type: "password", autoComplete: "new-password", placeholder: "Ít nhất 8 ký tự" })}
        </EditableRow>
      </Card>
    </Page>
  );
}

// ---------- Profile ----------
function ProfilePage({ user, draft, setDraft }) {
  const { toast } = useOverlay();
  const bannerRef = useRef(null);

  const handleBanner = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/gif"].includes(file.type)) {
      return toast("Hãy chọn ảnh JPG, PNG hoặc GIF.", { tone: "info" });
    }
    if (file.size > MAX_BANNER_BYTES) return toast("Ảnh bìa tối đa 2 MB.", { tone: "info" });
    const reader = new FileReader();
    reader.onload = () => setDraft({ ...draft, bannerUrl: reader.result });
    reader.readAsDataURL(file);
  };

  return (
    <Page title="Hồ sơ" description="Thông tin này hiện trong cửa sổ hồ sơ khi người khác bấm vào tên bạn.">
      <Field label="Giới thiệu bản thân (Bio)" htmlFor="bio">
        <textarea
          id="bio"
          className="ui-input sinput sbio"
          rows={4}
          maxLength={BIO_MAX}
          placeholder="Viết vài dòng về bạn…"
          value={draft.bio}
          onChange={(event) => setDraft({ ...draft, bio: event.target.value })}
        />
        <p className="ui-hint" aria-live="polite">{draft.bio.length}/{BIO_MAX}</p>
      </Field>

      <Field label="Trạng thái" htmlFor="presence">
        <select
          id="presence"
          className="ui-input sinput"
          value={draft.presence}
          onChange={(event) => setDraft({ ...draft, presence: event.target.value })}
        >
          <option value="online">Online</option>
          <option value="idle">Idle</option>
          <option value="dnd">Do Not Disturb</option>
          <option value="offline">Offline</option>
        </select>
      </Field>

      <Field label="Trạng thái tùy chỉnh" htmlFor="custom-status">
        <div className="sprofile__status-fields">
          <input
            id="custom-status-emoji"
            className="ui-input sinput"
            maxLength={8}
            aria-label="Emoji trạng thái"
            placeholder="🙂"
            value={draft.customStatusEmoji}
            onChange={(event) => setDraft({ ...draft, customStatusEmoji: event.target.value })}
          />
          <input
            id="custom-status"
            className="ui-input sinput"
            maxLength={80}
            placeholder="Bạn đang làm gì?"
            value={draft.customStatusText}
            onChange={(event) => setDraft({ ...draft, customStatusText: event.target.value })}
          />
        </div>
      </Field>

      <Field label="Ảnh bìa (JPG, PNG hoặc GIF)" htmlFor="profile-banner">
        <button
          id="profile-banner"
          className="ui-btn ui-btn--secondary sbtn-small"
          type="button"
          onClick={() => bannerRef.current?.click()}
        >
          Chọn ảnh bìa
        </button>
        <input
          ref={bannerRef}
          type="file"
          accept="image/jpeg,image/png,image/gif"
          hidden
          onChange={handleBanner}
        />
        <p className="ui-hint">JPG, PNG hoặc GIF, tối đa 2 MB.</p>
      </Field>

      <Group title="Xem trước">
        <div className="sprofile">
          <div
            className="sprofile__banner"
            style={draft.bannerUrl ? { backgroundImage: `url("${draft.bannerUrl}")` } : undefined}
          />
          <Avatar user={user} size={48} status={false} />
          <div>
            <p className="srow__title">{user.name}</p>
            <p className="srow__desc">{draft.bio.trim() || "Chưa có giới thiệu."}</p>
          </div>
        </div>
      </Group>
    </Page>
  );
}

// ---------- Appearance (matches Figma "Giao diện") ----------
function ThemeCard({ id, label, selected, onSelect }) {
  return (
    <button className="theme-card" type="button" role="radio" aria-checked={selected} onClick={() => onSelect(id)}>
      <span className="theme-card__swatch" data-theme-preview={id} aria-hidden="true">
        <i /><i /><i />
      </span>
      <span className="theme-card__label">{label}</span>
    </button>
  );
}

function AppearancePage({ user, draft, setDraft }) {
  const forcedSaver = autoSaver();
  const forcedMotion = autoReduceMotion();
  const set = (patch) => setDraft({ ...draft, ...patch });
  const [gifAutoplay, setGifAutoplay] = useGifAutoplay();

  return (
    <Page title="Giao diện" description="Tùy chỉnh chủ đề, hiệu ứng và kích thước hiển thị của ứng dụng.">
      <Group title="Chủ đề (Theme)">
        <div className="theme-grid" role="radiogroup" aria-label="Chủ đề">
          <ThemeCard id="dark" label="Tối" selected={draft.theme === "dark"} onSelect={(theme) => set({ theme })} />
          <ThemeCard id="light" label="Sáng" selected={draft.theme === "light"} onSelect={(theme) => set({ theme })} />
        </div>
      </Group>

      <Group title="Hiệu năng & Hiệu ứng kính">
        <Card>
          <ToggleRow
            title="Chế độ tiết kiệm tài nguyên (Tắt blur, dùng nền đặc)"
            description={
              forcedSaver
                ? "Đang tự động bật vì hệ thống yêu cầu giảm độ trong suốt hoặc không hỗ trợ blur."
                : "Tự động kích hoạt khi bật prefers-reduced-transparency hoặc máy không hỗ trợ blur"
            }
            checked={draft.saver || forcedSaver}
            disabled={forcedSaver}
            onChange={(saver) => set({ saver })}
          />
          <ToggleRow
            title="Giảm chuyển động (prefers-reduced-motion)"
            description={forcedMotion ? "Đang tự động bật theo cài đặt của hệ điều hành." : undefined}
            checked={draft.reduceMotion || forcedMotion}
            disabled={forcedMotion}
            onChange={(reduceMotion) => set({ reduceMotion })}
          />
        </Card>
      </Group>

      <Group title="Cỡ chữ & Mật độ hiển thị">
        <Segmented label="Cỡ chữ tin nhắn" options={[12, 14, 18]} value={draft.fontSize} onChange={(fontSize) => set({ fontSize })} format={(v) => `${v}px`} />
        <Segmented label="Tỷ lệ giao diện" options={UI_SCALE_OPTIONS} value={draft.uiScale} onChange={(uiScale) => set({ uiScale })} format={(v) => `${v}%`} />
        <Card>
          <ToggleRow title="Chế độ gọn" description="Thu hẹp khoảng cách giữa các tin nhắn." checked={draft.compact} onChange={(compact) => set({ compact })} />
        </Card>
        <Card>
          <ToggleRow title="Tự phát GIF" description="Chạy GIF khi app đang được chọn. Tắt đi thì chỉ chạy khi rê chuột vào." checked={gifAutoplay} onChange={setGifAutoplay} />
        </Card>
        <div className="spreview" data-compact={draft.compact || undefined} style={{ "--preview-size": `${draft.fontSize}px` }} aria-label="Xem trước tin nhắn">
          <div className="spreview__msg">
            <Avatar user={user} size={32} status={false} />
            <div>
              <p className="spreview__meta"><strong>{user.name}</strong><span>14:32</span></p>
              <p className="spreview__text">Mình vừa cập nhật bản thiết kế mới nhé!</p>
            </div>
          </div>
          <div className="spreview__msg">
            <Avatar user={user} size={32} status={false} />
            <div>
              <p className="spreview__meta"><strong>{user.name}</strong><span>14:33</span></p>
              <p className="spreview__text">Bạn xem thử và góp ý giúp mình nhé.</p>
            </div>
          </div>
        </div>
      </Group>
    </Page>
  );
}

// ---------- Notifications & sounds ----------
function NotificationsPage() {
  const [prefs] = usePreferences();

  const toggleDesktop = async (on) => {
    setPreferences({ notifyDesktop: on });
    // Ask once so notifications can also show while the window is hidden
    if (on && typeof Notification !== "undefined" && Notification.permission === "default") {
      try {
        await Notification.requestPermission();
      } catch {
        /* the platform refused: the in-app card still works */
      }
    }
  };

  return (
    <Page title="Thông báo & Âm thanh" description="Chọn cách ứng dụng báo khi có tin nhắn mới.">
      <Card>
        <ToggleRow
          title="Thông báo desktop"
          description="Hiện thẻ tin nhắn mới trong ứng dụng, và thông báo của hệ điều hành khi cửa sổ đang ẩn."
          checked={prefs.notifyDesktop}
          onChange={toggleDesktop}
        />
        <ToggleRow title="Âm báo tin nhắn mới" description="Phát một tiếng chuông ngắn khi có tin nhắn mới ở kênh bạn không đang xem." checked={prefs.notifySound} onChange={(notifySound) => setPreferences({ notifySound })} />
      </Card>
      <div>
        <button className="ui-btn ui-btn--secondary sbtn-small" type="button" onClick={playNotificationSound}>Nghe thử âm báo</button>
      </div>
    </Page>
  );
}

// ---------- Language & shortcuts ----------
const SHORTCUTS = [
  { label: "Chuyển nhanh", keys: ["Ctrl", "K"] },
  { label: "Tắt/bật mic", keys: ["Ctrl", "M"] },
  { label: "Tăng kích thước giao diện", keys: ["Ctrl", "+"] },
  { label: "Giảm kích thước giao diện", keys: ["Ctrl", "-"] },
  { label: "Đóng hộp thoại hoặc menu", keys: ["Esc"] },
];

function HotkeysPage() {
  const [prefs] = usePreferences();
  return (
    <Page title="Phím tắt & Ngôn ngữ">
      <Group title="Ngôn ngữ">
        <select className="ui-input sinput" aria-label="Ngôn ngữ" value={prefs.language} onChange={(event) => setPreferences({ language: event.target.value })}>
          <option value="vi">Tiếng Việt</option>
          <option value="en" disabled>English (sắp có)</option>
        </select>
      </Group>
      <Group title="Phím tắt">
        <Card>
          {SHORTCUTS.map(({ label, keys }) => (
            <div className="srow" key={label}>
              <p className="srow__title">{label}</p>
              <span className="skeys">
                {keys.map((key, index) => (
                  <span key={key}>{index > 0 && <em>+</em>}<kbd>{key}</kbd></span>
                ))}
              </span>
            </div>
          ))}
        </Card>
      </Group>
    </Page>
  );
}

// ---------- Voice & video ----------
function VoicePage() {
  const [prefs] = usePreferences();
  const [devices, setDevices] = useState({ input: [], output: [] });
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState("Đang chờ…");
  const [level, setLevel] = useState(0);
  const stopRef = useRef(null);

  useEffect(() => {
    navigator.mediaDevices?.enumerateDevices?.().then((list) => {
      setDevices({
        input: list.filter((d) => d.kind === "audioinput"),
        output: list.filter((d) => d.kind === "audiooutput"),
      });
    }).catch(() => {});
    return () => stopRef.current?.();
  }, []);

  const stop = () => {
    stopRef.current?.();
    stopRef.current = null;
    setTesting(false);
    setLevel(0);
    setStatus("Đang chờ…");
  };

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: prefs.micDevice ? { deviceId: { exact: prefs.micDevice } } : true,
      });
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      const audio = new AudioContextClass();
      const analyser = audio.createAnalyser();
      analyser.fftSize = 512;
      audio.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);
      let frame;
      const tick = () => {
        analyser.getByteTimeDomainData(data);
        const peak = data.reduce((max, v) => Math.max(max, Math.abs(v - 128)), 0);
        setLevel(Math.min(100, Math.round((peak / 128) * 160)));
        frame = requestAnimationFrame(tick);
      };
      tick();
      stopRef.current = () => {
        cancelAnimationFrame(frame);
        stream.getTracks().forEach((track) => track.stop());
        audio.close();
      };
      setTesting(true);
      setStatus("Đang nghe… hãy nói thử");
    } catch {
      setStatus("Không truy cập được micro");
    }
  };

  const label = (device, index, fallback) => device.label || `${fallback} ${index + 1}`;

  return (
    <Page title="Giọng nói & Video" description="Chọn thiết bị âm thanh. Các lựa chọn này được dùng cho cuộc gọi tiếp theo.">
      <Field label="Thiết bị đầu vào / Micro" htmlFor="mic-device">
        <select
          id="mic-device"
          className="ui-input sinput"
          value={prefs.micDevice}
          onChange={(event) => setPreferences({ micDevice: event.target.value })}
        >
          <option value="">Micro mặc định</option>
          {devices.input.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{label(d, i, "Micro")}</option>)}
        </select>
      </Field>
      <Field label="Thiết bị đầu ra / Tai nghe" htmlFor="out-device">
        <select
          id="out-device"
          className="ui-input sinput"
          value={prefs.outputDevice}
          onChange={(event) => setPreferences({ outputDevice: event.target.value })}
        >
          <option value="">Tai nghe mặc định</option>
          {devices.output.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{label(d, i, "Loa")}</option>)}
        </select>
      </Field>
      <Field label="Độ nhạy đầu vào" htmlFor="mic-sensitivity" hint="Âm thanh dưới mức này sẽ không được tính là đang nói.">
        <input
          id="mic-sensitivity"
          className="volume-pop__slider"
          type="range"
          min="0"
          max="100"
          value={prefs.micSensitivity}
          style={{ "--pct": `${prefs.micSensitivity}%` }}
          onChange={(event) => setPreferences({ micSensitivity: Number(event.target.value) })}
        />
      </Field>
      <div className="smic">
        <button className="ui-btn ui-btn--secondary sbtn-small" type="button" onClick={testing ? stop : start}>
          {testing ? "Dừng kiểm tra" : "Kiểm tra mic"}
        </button>
        <span className="smic__meter" role="meter" aria-label="Mức âm thanh" aria-valuemin={0} aria-valuemax={100} aria-valuenow={level}>
          <i style={{ width: `${level}%` }} data-active={level >= prefs.micSensitivity || undefined} />
          <b style={{ left: `${prefs.micSensitivity}%` }} />
        </span>
        <span className="srow__desc" role="status">{status}</span>
      </div>
    </Page>
  );
}

// ---------- Screen ----------
export default function UserSettings({ user, initialPage = "account", onUpdateProfile, onSignOut, onClose }) {
  const { toast } = useOverlay();
  const [prefs] = usePreferences();
  const [page, setPage] = useState(initialPage);

  const saved = {
    ...Object.fromEntries(APPEARANCE_KEYS.map((key) => [key, prefs[key]])),
    bio: user.bio ?? "",
    presence: user.presence ?? "online",
    customStatusEmoji: user.customStatusEmoji ?? "",
    customStatusText: user.customStatusText ?? "",
    bannerUrl: user.bannerUrl ?? null,
  };
  const [draft, setDraft] = useState(saved);
  const dirty = Object.keys(saved).some((key) => draft[key] !== saved[key]);

  const save = async () => {
    const { bio, presence, customStatusEmoji, customStatusText, bannerUrl, ...appearance } = draft;
    try {
      await setPreferences(appearance);
      if (
        bio !== saved.bio ||
        presence !== saved.presence ||
        customStatusEmoji !== saved.customStatusEmoji ||
        customStatusText !== saved.customStatusText ||
        bannerUrl !== saved.bannerUrl
      ) {
        await onUpdateProfile({
          bio: bio.trim(),
          presence,
          customStatusEmoji: customStatusEmoji.trim(),
          customStatusText: customStatusText.trim(),
          bannerUrl,
        });
      }
      setDraft({
        ...draft,
        bio: bio.trim(),
        customStatusEmoji: customStatusEmoji.trim(),
        customStatusText: customStatusText.trim(),
        bannerUrl,
      });
      toast("Đã lưu thay đổi");
    } catch (error) {
      toast(error.message, { tone: "info" });
    }
  };

  const nav = [
    {
      heading: "Cài đặt người dùng",
      items: [
        { id: "account", label: "Tài khoản", icon: UserRound },
        { id: "profile", label: "Hồ sơ", icon: IdCard },
        { id: "appearance", label: "Giao diện", icon: Palette },
        { id: "notifications", label: "Thông báo & Âm thanh", icon: Bell },
        { id: "hotkeys", label: "Phím tắt & Ngôn ngữ", icon: Keyboard },
      ],
    },
    { heading: "Thoại & Hình ảnh", items: [{ id: "voice", label: "Giọng nói & Video", icon: Mic }] },
    { items: [{ id: "signout", label: "Đăng xuất", icon: LogOut, danger: true, onClick: () => { onClose(); onSignOut(); } }] },
  ];

  return (
    <SettingsShell
      label="Cài đặt người dùng"
      nav={nav}
      active={page}
      onSelect={setPage}
      onClose={onClose}
      dirty={dirty}
      onSave={save}
      onReset={() => setDraft(saved)}
      profile={user}
      onProfile={() => setPage("profile")}
      searchable
    >
      {page === "account" && <AccountPage user={user} onUpdateProfile={onUpdateProfile} />}
      {page === "profile" && <ProfilePage user={user} draft={draft} setDraft={setDraft} />}
      {page === "appearance" && <AppearancePage user={user} draft={draft} setDraft={setDraft} />}
      {page === "notifications" && <NotificationsPage />}
      {page === "hotkeys" && <HotkeysPage />}
      {page === "voice" && <VoicePage />}
    </SettingsShell>
  );
}
