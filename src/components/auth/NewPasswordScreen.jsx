import { useState } from "react";
import "./NewPasswordScreen.css";

// Shown after opening the reset link from the email
export default function NewPasswordScreen({ email, onSave, onCancel }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (password.length < 8) return setError("Mật khẩu cần ít nhất 8 ký tự.");
    if (password !== confirm) return setError("Hai mật khẩu chưa giống nhau.");
    setError("");
    setSaving(true);
    try {
      await onSave(password);
    } catch (saveError) {
      setError(`Không đổi được mật khẩu: ${saveError.message}`);
      setSaving(false);
    }
  };

  return (
    <main className="newpass">
      <form className="newpass__card" onSubmit={submit} noValidate>
        <h1>Đặt mật khẩu mới</h1>
        <p>Cho tài khoản {email}</p>
        <label className="ui-label" htmlFor="new-password">Mật khẩu mới</label>
        <input id="new-password" className="ui-input" type="password" autoComplete="new-password" autoFocus value={password} onChange={(event) => setPassword(event.target.value)} />
        <label className="ui-label" htmlFor="confirm-password">Nhập lại mật khẩu</label>
        <input id="confirm-password" className="ui-input" type="password" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} />
        {error && <p className="ui-error" role="alert">{error}</p>}
        <button className="ui-btn ui-btn--primary" type="submit" disabled={saving}>{saving ? "Đang lưu…" : "Đổi mật khẩu"}</button>
        <button className="ui-btn ui-btn--ghost" type="button" onClick={onCancel}>Hủy và đăng xuất</button>
      </form>
    </main>
  );
}
