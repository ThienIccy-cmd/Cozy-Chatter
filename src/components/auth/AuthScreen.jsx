import { useState } from "react";
import { Eye, EyeOff, LoaderCircle, Lock, Mail, MessageCircle, User } from "lucide-react";
import { useOverlay } from "../../overlays/OverlayProvider";
import WindowControls from "../layout/WindowControls";
import authArt from "../../data/img/banner (1).png";
import "../../overlays/overlays.css";
import "../modals/modal.css";
import "./AuthScreen.css";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STRENGTH = ["Quá ngắn", "Yếu", "Trung bình", "Khá", "Mạnh"];

function passwordScore(password) {
  if (password.length < 8) return 0;
  let score = 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 14) score += 1;
  return score;
}

function validate(mode, values) {
  const errors = {};
  if (mode === "register") {
    const length = values.name.trim().length;
    if (length < 2 || length > 32) errors.name = "Tên hiển thị cần từ 2 đến 32 ký tự.";
  }
  if (!EMAIL_RE.test(values.email.trim())) errors.email = "Hãy nhập email hợp lệ, ví dụ name@email.com.";
  if (mode === "login") {
    if (!values.password) errors.password = "Hãy nhập mật khẩu.";
  } else if (values.password.length < 8) {
    errors.password = "Mật khẩu cần ít nhất 8 ký tự.";
  }
  return errors;
}

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.91c1.7-1.57 2.69-3.88 2.69-6.62z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.81 5.96-2.18l-2.91-2.26c-.8.54-1.84.86-3.05.86-2.34 0-4.33-1.58-5.04-3.71H.96v2.33A9 9 0 0 0 9 18z" />
      <path fill="#FBBC05" d="M3.96 10.71A5.41 5.41 0 0 1 3.68 9c0-.59.1-1.17.28-1.71V4.96H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.04l3-2.33z" />
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.58-2.58A9 9 0 0 0 9 0 9 9 0 0 0 .96 4.96l3 2.33C4.67 5.16 6.66 3.58 9 3.58z" />
    </svg>
  );
}

function AuthField({ id, label, icon: Icon, error, trailing, className = "", ...inputProps }) {
  return (
    <div className={`ui-field ${className}`.trim()} data-invalid={error ? "true" : undefined}>
      <label className="ui-label ui-label--plain" htmlFor={id}>{label}</label>
      <div className="ui-input-wrap">
        <Icon size={16} strokeWidth={1.6} aria-hidden="true" />
        <input
          id={id}
          className="ui-input"
          data-icon=""
          data-trailing={trailing ? "" : undefined}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          {...inputProps}
        />
        {trailing}
      </div>
      {error && <p className="ui-error auth__error" id={`${id}-error`} role="alert">{error}</p>}
    </div>
  );
}

function AnimatedTitle({ text }) {
  const words = text.split(" ");
  return (
    <h1 className="auth__title" aria-label={text}>
      {words.map((word, index) => (
        <span key={`${index}-${word}`}>
          <span
            className="auth__word"
            style={{ "--word-index": index }}
            aria-hidden="true"
          >
            {word}
          </span>
          {index < words.length - 1 ? " " : ""}
        </span>
      ))}
    </h1>
  );
}

const COPY = {
  login: {
    eyebrow: "Đăng nhập vào",
    title: "Nơi cuộc trò chuyện trở nên gần gũi",
    submit: "Đăng nhập",
    busy: "Đang đăng nhập…",
    switchPrompt: "Chưa có tài khoản?",
    switchPrompt: "Quên mật khẩu?",
    switchAction: "Đăng ký",
  },
  register: {
    eyebrow: "Tạo tài khoản mới",
    title: "Bắt đầu kết nối cùng bạn bè",
    submit: "Tạo tài khoản",
    busy: "Đang tạo tài khoản…",
    switchPrompt: "Đã có tài khoản?",
    switchAction: "Đăng nhập",
  },
};

export default function AuthScreen({ onAuth, onReset }) {
  const { toast } = useOverlay();
  const [mode, setMode] = useState("login");
  const [values, setValues] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const copy = COPY[mode];
  const score = passwordScore(values.password);

  const change = (field) => (event) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const switchMode = (next) => {
    setMode(next);
    setErrors({});
  };

  const submit = async (event) => {
    event.preventDefault();
    if (busy || leaving) return;

    const found = validate(mode, values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    try {
      await onAuth({
        mode,
        email: values.email.trim(),
        password: values.password,
        name: values.name.trim(),
      });
      setLeaving(true);
      await new Promise((resolve) => setTimeout(resolve, 260));
    } catch (error) {
      setErrors({ form: error.message });
      setBusy(false);
    }
  };

  const forgotPassword = async () => {
    if (!EMAIL_RE.test(values.email.trim())) {
      setErrors({ email: "Nhập email của bạn trước, rồi bấm “Quên mật khẩu?” lần nữa." });
      document.getElementById("auth-email")?.focus();
      return;
    }
    try {
      await onReset(values.email.trim());
      toast(`Nếu ${values.email.trim()} tồn tại, chúng tôi sẽ gửi hướng dẫn đặt lại mật khẩu.`, { tone: "info" });
    } catch (error) {
      setErrors({ form: error.message });
    }
  };

  return (
    <main className={`auth${leaving ? " auth--leaving" : ""}`}>
      <div
        className="auth__backdrop"
        style={{ backgroundImage: `url(${authArt})` }}
        aria-hidden="true"
      />

      <header className="auth__bar" data-tauri-drag-region>
        <div className="title-bar__controls" data-tauri-drag-region>
          <WindowControls />
        </div>
      </header>

      <div className="auth__main">
        <section className="auth__card" aria-label="Đăng nhập hoặc đăng ký">
          <div className="auth__art">
            <div className="auth__art-float">
              <img src={authArt} alt="Tranh phong cảnh ấm áp" />
            </div>
          </div>

          <div className="auth__panel">
            <form className="auth__form" key={mode} onSubmit={submit} noValidate>
              <div className="auth__heading">
                <span className="auth__eyebrow auth__stagger" style={{ "--stagger": 0 }}>
                  {copy.eyebrow}
                </span>
                <AnimatedTitle text={copy.title} />
              </div>

              {errors.form && <p className="ui-error auth__error" role="alert">{errors.form}</p>}

              {mode === "register" && (
                <AuthField
                  id="auth-name"
                  label="Tên hiển thị"
                  icon={User}
                  className="auth__stagger"
                  style={{ "--stagger": 2 }}
                  type="text"
                  placeholder="Bạn muốn được gọi là gì?"
                  autoComplete="nickname"
                  maxLength={32}
                  autoFocus
                  value={values.name}
                  error={errors.name}
                  onChange={change("name")}
                />
              )}

              <AuthField
                id="auth-email"
                label="Email"
                icon={Mail}
                className="auth__stagger"
                style={{ "--stagger": mode === "register" ? 3 : 2 }}
                type="email"
                placeholder="Nhập email của bạn"
                autoComplete="email"
                autoFocus={mode === "login"}
                value={values.email}
                error={errors.email}
                onChange={change("email")}
              />

              <div
                className="auth__password auth__stagger"
                style={{ "--stagger": mode === "register" ? 4 : 3 }}
              >
                <AuthField
                  id="auth-password"
                  label="Mật khẩu"
                  icon={Lock}
                  type={showPassword ? "text" : "password"}
                  placeholder={mode === "login" ? "Nhập mật khẩu" : "Ít nhất 8 ký tự"}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  value={values.password}
                  error={errors.password}
                  onChange={change("password")}
                  trailing={
                    <button
                      className="ui-input-action auth__eye-btn"
                      type="button"
                      aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((visible) => !visible)}
                    >
                      <span className="auth__eye-icon" key={showPassword ? "hide" : "show"}>
                        {showPassword ? <EyeOff size={16} strokeWidth={1.6} /> : <Eye size={16} strokeWidth={1.6} />}
                      </span>
                    </button>
                  }
                />

                {mode === "login" ? (
                  <button className="auth__link" type="button" onClick={forgotPassword}>
                    Quên mật khẩu?
                  </button>
                ) : (
                  values.password && (
                    <div className="auth__strength" data-score={score}>
                      <span aria-hidden="true">
                        {[1, 2, 3, 4].map((step) => (
                          <i key={step} data-on={score >= step || undefined} />
                        ))}
                      </span>
                      <em>Độ mạnh: {STRENGTH[score]}</em>
                    </div>
                  )
                )}
              </div>

              <div
                className="auth__actions auth__stagger"
                style={{ "--stagger": mode === "register" ? 5 : 4 }}
              >
                <button className="auth__submit" type="submit" disabled={busy || leaving}>
                  {busy ? (
                    <>
                      <LoaderCircle className="auth__spinner" size={16} strokeWidth={2} />
                      {copy.busy}
                    </>
                  ) : (
                    copy.submit
                  )}
                </button>

                <button
                  className="auth__google"
                  type="button"
                  onClick={() => toast("Đăng nhập bằng Google chưa được kết nối.", { tone: "info" })}
                >
                  <GoogleMark />
                  Tiếp tục với Google
                </button>
              </div>

              <p
                className="auth__switch auth__stagger"
                style={{ "--stagger": mode === "register" ? 6 : 5 }}
              >
                {copy.switchPrompt}{" "}
                <button
                  type="button"
                  className="auth__switch-btn"
                  onClick={() => switchMode(mode === "login" ? "register" : "login")}
                >
                  {copy.switchAction}
                </button>
              </p>
            </form>
          </div>
        </section>
      </div>

      <footer className="auth__footer auth__stagger" style={{ "--stagger": 7 }}>
        <div className="auth__brand">
          <span className="auth__logo" aria-hidden="true">
            <MessageCircle size={16} strokeWidth={2.2} />
          </span>
          <span className="auth__wordmark">cozy chatter</span>
        </div>
        <p className="auth__tagline">
          Không gian trò chuyện ấm áp dành cho bạn bè.
        </p>
      </footer>
    </main>
  );
}
