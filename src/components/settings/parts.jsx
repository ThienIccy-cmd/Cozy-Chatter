import { useId, useRef, useState } from "react";
import { Pencil, Search } from "lucide-react";
import Modal from "../modals/Modal";
import Avatar from "../common/Avatar";
import "../modals/modal.css";
import "./settings.css";

// ---------- Shell: nav on the left, page on the right, unsaved-changes bar at the bottom ----------
// nav: [{ heading?, items: [{ id, label, icon, badge?, danger?, disabled?, onClick? }] }]
export function SettingsShell({
  label,
  nav,
  active,
  onSelect,
  onClose,
  dirty,
  onSave,
  onReset,
  saveLabel = "Lưu thay đổi",
  profile,
  onProfile,
  searchable = false,
  children,
}) {
  const [nag, setNag] = useState(0);
  const [query, setQuery] = useState("");
  const navRef = useRef(null);
  const normalizedQuery = query.trim().toLocaleLowerCase("vi");
  const filteredNav = normalizedQuery
    ? nav.map((section) => ({
      ...section,
      items: section.items.filter((item) => item.label.toLocaleLowerCase("vi").includes(normalizedQuery)),
    })).filter((section) => section.items.length > 0)
    : nav;

  // Esc or a click outside must not throw away unsaved changes: flash the bar instead
  const requestClose = () => {
    if (dirty) setNag((count) => count + 1);
    else onClose();
  };

  const moveFocus = (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const buttons = [...navRef.current.querySelectorAll("button:not(:disabled)")];
    const index = buttons.indexOf(document.activeElement);
    const step = event.key === "ArrowDown" ? 1 : -1;
    buttons[(index + step + buttons.length) % buttons.length]?.focus();
  };

  return (
    <Modal label={label} width="min(1200px, calc(100vw - 48px))" showClose={false} className="settings" onClose={requestClose}>
      <nav className="settings__nav" ref={navRef} aria-label={label} onKeyDown={moveFocus}>
        {profile && (
          <div className="settings__profile">
            <Avatar user={profile} size={44} status={false} />
            <div className="settings__profile-text">
              <strong>{profile.name}</strong>
              <span>{profile.email}</span>
            </div>
            {onProfile && (
              <button
                className="settings__profile-edit"
                type="button"
                aria-label="Chỉnh sửa hồ sơ"
                onClick={onProfile}
              >
                <Pencil size={14} strokeWidth={1.8} aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {searchable && (
          <label className="settings__search">
            <Search size={15} strokeWidth={1.7} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Tìm cài đặt..."
              aria-label="Tìm cài đặt"
            />
          </label>
        )}

        {filteredNav.map((section, index) => (
          <div className="settings__section" key={section.heading ?? index}>
            {section.heading && <h2 className="settings__heading">{section.heading}</h2>}
            <div role="tablist" aria-orientation="vertical" className="settings__items">
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    className="settings__item"
                    type="button"
                    role="tab"
                    aria-selected={!item.onClick && item.id === active}
                    aria-disabled={item.disabled || undefined}
                    data-danger={item.danger || undefined}
                    tabIndex={item.disabled ? -1 : undefined}
                    onClick={() => !item.disabled && (item.onClick ? item.onClick() : onSelect(item.id))}
                  >
                    {Icon && <Icon size={16} strokeWidth={1.7} aria-hidden="true" />}
                    <span className="settings__item-label">{item.label}</span>
                    {item.badge && <span className="settings__badge">{item.badge}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        {normalizedQuery && filteredNav.length === 0 && (
          <p className="settings__empty">Không tìm thấy cài đặt phù hợp.</p>
        )}
      </nav>

      <div className="settings__main">
        <button className="settings__esc" type="button" aria-label="Đóng cài đặt" onClick={requestClose}>
          <kbd>ESC</kbd>
        </button>
        <div className="settings__scroll" role="tabpanel">
          {children}
        </div>

        {dirty && (
          <div className="settings__bar" key={nag} data-nag={nag > 0 || undefined} role="status">
            <span>Bạn có thay đổi chưa lưu</span>
            <button className="ui-btn ui-btn--ghost settings__bar-btn" type="button" onClick={onReset}>Đặt lại</button>
            <button className="ui-btn ui-btn--primary settings__bar-btn" type="button" onClick={onSave}>{saveLabel}</button>
          </div>
        )}
      </div>
    </Modal>
  );
}

// ---------- Page building blocks ----------
export function Page({ title, description, wide, children }) {
  return (
    <section className="spage" data-wide={wide || undefined}>
      <h1 className="spage__title">{title}</h1>
      {description && <p className="spage__desc">{description}</p>}
      {children}
    </section>
  );
}

export function Group({ title, children }) {
  return (
    <div className="sgroup">
      {title && <h2 className="sgroup__title">{title}</h2>}
      {children}
    </div>
  );
}

// A card holding rows separated by hairlines
export function Card({ children, className = "" }) {
  return <div className={`scard ${className}`}>{children}</div>;
}

export function ToggleRow({ title, description, checked, onChange, disabled }) {
  const id = useId();
  return (
    <div className="srow">
      <div className="srow__text">
        <p className="srow__title" id={id}>{title}</p>
        {description && <p className="srow__desc">{description}</p>}
      </div>
      <button
        className="ui-switch"
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        disabled={disabled}
        onClick={() => onChange(!checked)}
      />
    </div>
  );
}

export function Segmented({ label, options, value, onChange, format = String }) {
  return (
    <div className="ui-segmented sseg" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button
          key={option}
          className="ui-segmented__item"
          type="button"
          role="radio"
          aria-checked={option === value}
          onClick={() => onChange(option)}
        >
          {format(option)}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, htmlFor, hint, children }) {
  return (
    <div className="ui-field sfield">
      <label className="ui-label ui-label--plain" htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && <p className="ui-hint">{hint}</p>}
    </div>
  );
}

export function DangerZone({ title, description, children }) {
  return (
    <div className="sdanger">
      <h2>{title}</h2>
      <p>{description}</p>
      {children}
    </div>
  );
}
