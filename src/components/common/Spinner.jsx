import "./Spinner.css";

// Ring spinner. Takes its colour from the surrounding text colour.
export default function Spinner({ size = 16, label }) {
  return (
    <span
      className="spinner"
      style={{ "--size": `${size}px` }}
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : "true"}
    />
  );
}

// "Đang tải" with a large and a small spinner, as in the loading-state design
export function LoadingRow({ text = "Đang tải" }) {
  return (
    <div className="loading-row" role="status">
      <Spinner size={24} />
      <Spinner size={16} />
      <span>{text}</span>
    </div>
  );
}
