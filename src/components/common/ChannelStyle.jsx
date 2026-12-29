import { useState } from "react";
import { Ban, ChevronDown } from "lucide-react";
import "./ChannelStyle.css";

const ICONS = ["💬", "📢", "🎮", "🎵", "🎨", "📚", "💻", "📷", "🍜", "☕", "🌙", "🌿", "🔥", "⭐", "🐱", "❓"];
const COLORS = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#14b8a6", "#3b82f6", "#8b5cf6", "#ec4899"];

// Mixed with the text colour so light colours stay readable on both themes
export const channelTint = (channel) =>
  channel.color ? { color: `color-mix(in srgb, ${channel.color} 75%, var(--text-strong))`, "--tint": channel.color } : undefined;

// The channel's emoji, or the usual icon, in the channel's colour
export function ChannelIcon({ channel, fallback: Fallback, size = 18 }) {
  return (
    <span className="channel-icon" style={channelTint(channel)} data-tint={(channel.icon && channel.color) || undefined} aria-hidden="true">
      {channel.icon || <Fallback size={size} strokeWidth={1.7} />}
    </span>
  );
}

// Folded into one row, so it does not crowd the dialog
export function ChannelStylePicker({ icon, color, onChange }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="channel-style">
      <button className="channel-style__toggle" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="channel-style__preview" style={{ color: color || undefined }}>{icon || "#"}</span>
        <span>Biểu tượng và màu</span>
        <ChevronDown size={16} />
      </button>
      {open && (
        <div className="channel-style__panel">
          <div className="channel-style__grid">
            {["", ...ICONS].map((item) => (
              <button key={item || "none"} type="button" aria-label={item ? `Biểu tượng ${item}` : "Biểu tượng mặc định"} aria-pressed={icon === item} onClick={() => onChange({ icon: item })}>
                {item || <Ban size={14} />}
              </button>
            ))}
          </div>
          <div className="channel-style__grid">
            {["", ...COLORS].map((item) => (
              <button key={item || "none"} type="button" className="channel-style__swatch" aria-label={item ? `Màu ${item}` : "Màu mặc định"} aria-pressed={color === item} onClick={() => onChange({ color: item })}>
                <i style={{ background: item || undefined }} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
