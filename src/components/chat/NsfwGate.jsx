import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { currentUser } from "../../data/session";
import "./NsfwGate.css";

export default function NsfwGate({ channel, onBack, children }) {
  const key = `nsfw-ok:${currentUser.id}:${channel.id}`;
  const [accepted, setAccepted] = useState(() => {
    try {
      return localStorage.getItem(key) === "1";
    } catch {
      return false;
    }
  });
  if (!channel.nsfw || accepted) return children;

  const accept = () => {
    try {
      localStorage.setItem(key, "1");
    } catch {
      /* storage unavailable: ask again next time */
    }
    setAccepted(true);
  };

  return (
    <section className="nsfw">
      <TriangleAlert size={40} strokeWidth={1.5} />
      <h2>#{channel.name} có nội dung nhạy cảm</h2>
      <p>Kênh được đánh dấu NSFW. Chỉ tiếp tục nếu bạn đủ 18 tuổi và muốn xem.</p>
      <div>
        {onBack && <button className="ui-btn ui-btn--ghost" type="button" onClick={onBack}>Quay lại</button>}
        <button className="ui-btn ui-btn--primary" type="button" onClick={accept}>Tôi đủ 18 tuổi, tiếp tục</button>
      </div>
    </section>
  );
}
