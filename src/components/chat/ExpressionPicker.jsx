import { useState } from "react";
import EmojiMartPicker from "./EmojiMartPicker";
import StickerPicker from "./StickerPicker";
import "./ExpressionPicker.css";

export default function ExpressionPicker({ className = "", canSendSticker, onPickEmoji, onPickSticker }) {
  const [tab, setTab] = useState("emoji");

  return (
    <div className={`expression-picker ${className}`}>
      <div className="expression-picker__tabs" role="tablist">
        <button
          className="expression-picker__tab"
          role="tab"
          aria-selected={tab === "emoji"}
          onClick={() => setTab("emoji")}
        >
          Emoji
        </button>
        <button
          className="expression-picker__tab"
          role="tab"
          aria-selected={tab === "sticker"}
          disabled={!canSendSticker}
          onClick={() => setTab("sticker")}
        >
          Sticker
        </button>
      </div>

      <div className="expression-picker__body" role="tabpanel">
        {tab === "emoji" ? (
          <EmojiMartPicker onPick={onPickEmoji} />
        ) : (
          <StickerPicker onPick={onPickSticker} />
        )}
      </div>
    </div>
  );
}