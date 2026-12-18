import "./EmptyState.css";

// Centered "nothing here yet" block: icon, title, one line of help, optional button
export default function EmptyState({ icon: Icon, title, description, actionLabel, onAction }) {
  return (
    <div className="empty-state">
      <span className="empty-state__icon">
        <Icon size={30} strokeWidth={1.4} aria-hidden="true" />
      </span>
      <h2 className="empty-state__title">{title}</h2>
      {description && <p className="empty-state__text">{description}</p>}
      {actionLabel && (
        <button className="empty-state__action" type="button" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
