import { useState } from "react";
import { Plus } from "lucide-react";
import EmojiMartPicker from "./EmojiMartPicker";
import "./EmojiPicker.css";

const QUICK_EMOJIS = ["👍", "❤️", "😂", "🔥", "🎉", "😮", "😢"];

export default function EmojiPicker({ onPick, className = "" }) {
  const [expanded, setExpanded] = useState(false);

  if (expanded) {
    return (
      <div className={`emoji-picker emoji-picker--full ${className}`}>
        <EmojiMartPicker onPick={onPick} />
      </div>
    );
  }

  return (
    <div className={`emoji-picker ${className}`} role="menu" aria-label="Chọn emoji">
      {QUICK_EMOJIS.map((emoji) => (
        <button
          key={emoji}
          className="emoji-picker__item"
          role="menuitem"
          onClick={() => onPick(emoji)}
        >
          {emoji}
        </button>
      ))}
      <button
        className="emoji-picker__item"
        role="menuitem"
        aria-label="Xem thêm emoji"
        onClick={() => setExpanded(true)}
      >
        <Plus size={16} strokeWidth={1.6} />
      </button>
    </div>
  );
}