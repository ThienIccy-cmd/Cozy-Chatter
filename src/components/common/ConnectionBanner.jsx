import { TriangleAlert } from "lucide-react";
import Spinner from "./Spinner";
import "./ConnectionBanner.css";

// state: "online" (renders nothing) | "reconnecting" | "failed"
export default function ConnectionBanner({ state, onRetry }) {
  if (state === "online") return null;

  if (state === "reconnecting") {
    return (
      <div className="conn-banner" data-tone="warn" role="status">
        <Spinner size={16} />
        <p>Mất kết nối máy chủ. Đang thử kết nối lại...</p>
      </div>
    );
  }

  return (
    <div className="conn-banner" data-tone="error" role="alert">
      <TriangleAlert size={16} strokeWidth={1.8} aria-hidden="true" />
      <p>Không thể kết nối tới máy chủ</p>
      <button type="button" onClick={onRetry}>Thử lại</button>
    </div>
  );
}
