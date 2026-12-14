import { memo, useRef, useState } from "react";
import { Bookmark, Copy, CornerDownLeft, CornerUpLeft, Pencil, Pin, SmilePlus, Trash2 } from "lucide-react";
import { currentUser, users } from "../../data/mock";
import { formatTime } from "../../utils/time";
import { useDismiss } from "../../hooks/useDismiss";
import { useOverlay } from "../../overlays/OverlayProvider";
import EmojiPicker from "./EmojiPicker";
import MessageText from "./MessageText";
import "./MessageItem.css";

const UNKNOWN_USER = { name: "Ẩn danh", initial: "?" };
const stripMarkup = (text) => text.replace(/[*`]/g, "");

function ToolButton({ label, onClick, pressed, danger, children }) {
  return (
    <button
      className={`message__tool${danger ? " message__tool--danger" : ""}`}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

const MessageItem = memo(function MessageItem({
  message,
  replyTarget,
  grouped,
  onReply,
  onEdit,
  onDelete,
  onReact,
  onPin,
}) {
  const { toast, showContextMenu, showLightbox } = useOverlay();
  const [pickerOpen, setPickerOpen] = useState(false);
  const reactRef = useRef(null);
  useDismiss(reactRef, pickerOpen, () => setPickerOpen(false));

  const author = users[message.authorId] ?? UNKNOWN_USER;
  const own = message.authorId === currentUser.id;
  const replyAuthor = replyTarget ? users[replyTarget.authorId] ?? UNKNOWN_USER : null;

  const handleContextMenu = (event) => {
    const items = [
      { label: "Trả lời", icon: CornerUpLeft, onSelect: () => onReply(message) },
      {
        label: message.pinned ? "Bỏ ghim tin nhắn" : "Ghim tin nhắn",
        icon: Bookmark,
        onSelect: () => {
          onPin(message.id);
          toast(message.pinned ? "Đã bỏ ghim tin nhắn" : "Đã ghim tin nhắn");
        },
      },
    ];

    if (message.text) {
      items.push({
        label: "Sao chép văn bản",
        icon: Copy,
        onSelect: async () => {
          try {
            await navigator.clipboard.writeText(message.text);
            toast("Đã sao chép văn bản");
          } catch {
            toast("Không thể sao chép văn bản.", { tone: "info" });
          }
        },
      });
    }

    if (own) {
      items.push(
        { divider: true },
        { label: "Xóa tin nhắn", icon: Trash2, danger: true, onSelect: () => onDelete(message.id) },
      );
    }

    showContextMenu(event, items);
  };

  const handleReact = (emoji) => {
    onReact(message.id, emoji);
    setPickerOpen(false);
  };

  return (
    <article
      className="message"
      onContextMenu={handleContextMenu}
      data-grouped={grouped || undefined}
      data-picker-open={pickerOpen || undefined}
    >
      {message.replyToId &&
        (replyTarget ? (
          <div className="message__reply">
            <CornerDownLeft size={15} strokeWidth={1.6} />
            <span className="message__reply-avatar">{replyAuthor.initial}</span>
            <span className="message__reply-name">{replyAuthor.name}</span>
<span className="message__reply-text">
  {replyTarget.sticker ? "Sticker" : stripMarkup(replyTarget.text)}
</span>          </div>
        ) : (
          <div className="message__reply" data-deleted>
            <CornerDownLeft size={15} strokeWidth={1.6} />
            <span>Tin nhắn gốc đã bị xóa</span>
          </div>
        ))}

      <div className="message__row">
        {grouped ? (
          <span className="message__gutter" />
        ) : (
          <div className="message__avatar" aria-hidden="true">
            {author.initial}
          </div>
        )}

        <div className="message__body">
          {!grouped && (
            <header className="message__meta">
              <span className="message__author">{author.name}</span>
              <time className="message__time" dateTime={new Date(message.createdAt).toISOString()}>
                {formatTime(message.createdAt)}
              </time>
              {message.pinned && <Pin className="message__pin" size={12} strokeWidth={1.8} />}
            </header>
          )}

            {message.text && (
            <p className="message__text">
                <MessageText text={message.text} />
                {message.editedAt && <span className="message__edited">(đã chỉnh sửa)</span>}
            </p>
            )}
            {message.sticker && (
  <img
    className="message__sticker"
    src={message.sticker.url}
    alt={message.sticker.name}
    loading="lazy"
    decoding="async"
  />
)}
          {message.attachment && (
            <button
              className="message__image-button"
              type="button"
              aria-label={`Xem ảnh ${message.attachment.name}`}
              onClick={() => showLightbox(message.attachment)}
            >
              <img
                className="message__image"
                src={message.attachment.url}
                alt={message.attachment.name}
                loading="lazy"
              />
            </button>
          )}

          {message.reactions.length > 0 && (
            <div className="message__reactions">
              {message.reactions.map((reaction) => {
                const mine = reaction.userIds.includes(currentUser.id);
                return (
                  <button
                    key={reaction.emoji}
                    className="reaction"
                    data-mine={mine || undefined}
                    aria-pressed={mine}
                    aria-label={`${reaction.emoji} ${reaction.userIds.length}`}
                    onClick={() => onReact(message.id, reaction.emoji)}
                  >
                    <span>{reaction.emoji}</span>
                    {reaction.userIds.length}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="message__toolbar">
        <div className="message__react" ref={reactRef}>
          <ToolButton label="Thêm reaction" onClick={() => setPickerOpen((open) => !open)}>
            <SmilePlus size={16} strokeWidth={1.6} />
          </ToolButton>
          {pickerOpen && <EmojiPicker className="emoji-picker--toolbar" onPick={handleReact} />}
        </div>

        <ToolButton label="Trả lời" onClick={() => onReply(message)}>
          <CornerDownLeft size={16} strokeWidth={1.6} />
        </ToolButton>
        <ToolButton label="Ghim" pressed={Boolean(message.pinned)} onClick={() => onPin(message.id)}>
          <Pin size={16} strokeWidth={1.6} />
        </ToolButton>

        {own && (
  <>
    {!message.sticker && (
      <ToolButton label="Chỉnh sửa" onClick={() => onEdit(message)}>
        <Pencil size={16} strokeWidth={1.6} />
      </ToolButton>
    )}
    <ToolButton label="Xóa" danger onClick={() => onDelete(message.id)}>
      <Trash2 size={16} strokeWidth={1.6} />
    </ToolButton>
  </>
)}
      </div>
    </article>
  );
});

export default MessageItem;