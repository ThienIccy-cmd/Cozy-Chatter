import { useState } from "react";
import { stickerPacks } from "../../data/stickers";
import "./StickerPicker.css";

export default function StickerPicker({ onPick }) {
  const [packId, setPackId] = useState(stickerPacks[0]?.id);
  const pack = stickerPacks.find((item) => item.id === packId);

  if (!pack) {
    return (
      <div className="sticker-picker__empty">
        <strong>Chưa có sticker nào</strong>
        Bỏ file .webp vào <code>src/assets/stickers/ten-bo/</code>
      </div>
    );
  }

  return (
    <div className="sticker-picker">
      <div className="sticker-picker__grid">
        {pack.stickers.map((sticker) => (
          <button
            key={sticker.id}
            className="sticker-picker__item"
            aria-label={sticker.name}
            onClick={() => onPick(sticker)}
          >
            <img src={sticker.url} alt="" loading="lazy" decoding="async" />
          </button>
        ))}
      </div>

      <div className="sticker-picker__packs" role="tablist">
        {stickerPacks.map((item) => (
          <button
            key={item.id}
            className="sticker-picker__pack"
            role="tab"
            aria-selected={item.id === packId}
            aria-label={item.name}
            onClick={() => setPackId(item.id)}
          >
            <img src={item.icon} alt="" loading="lazy" decoding="async" />
          </button>
        ))}
      </div>
    </div>
  );
}