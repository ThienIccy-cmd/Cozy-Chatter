import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CornerDownLeft, Plus, SendHorizontal, Smile, X } from "lucide-react";
import { users } from "../../data/mock";
import { useDismiss } from "../../hooks/useDismiss";
import ExpressionPicker from "./ExpressionPicker";
import "./Composer.css";

export default function Composer({ channelName, mode, onSubmit, onSendSticker, onCancelMode }) {
  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const textareaRef = useRef(null);
  const fileRef = useRef(null);
  const emojiRef = useRef(null);
  const previousModeType = useRef(null);

  useDismiss(emojiRef, pickerOpen, () => setPickerOpen(false));

  // Grow with the text, up to 160px
  useLayoutEffect(() => {
    const el = textareaRef.current;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [draft]);

  // Entering edit mode loads the old text; leaving it clears the draft
  useEffect(() => {
    if (mode?.type === "edit") setDraft(mode.message.text);
    else if (previousModeType.current === "edit") setDraft("");
    previousModeType.current = mode?.type ?? null;

    if (mode) textareaRef.current?.focus();
  }, [mode]);

  const editing = mode?.type === "edit";
  const canSend = draft.trim().length > 0 || (Boolean(attachment) && !editing);

  const submit = () => {
    if (!canSend) return;
    onSubmit({ text: draft.trim(), attachment });
    setDraft("");
    setAttachment(null);
  };

  const handleKeyDown = (event) => {
    // isComposing: don't send while a Vietnamese IME (Telex/VNI) is still composing
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
    if (event.key === "Escape" && mode) onCancelMode();
  };

  const handleFile = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (attachment) URL.revokeObjectURL(attachment.url);
    setAttachment({ name: file.name, url: URL.createObjectURL(file) });
    event.target.value = "";
  };

  const removeAttachment = () => {
    URL.revokeObjectURL(attachment.url);
    setAttachment(null);
  };

  const insertEmoji = (emoji) => {
    const el = textareaRef.current;
    const start = el.selectionStart ?? draft.length;
    const end = el.selectionEnd ?? start;
    setDraft(draft.slice(0, start) + emoji + draft.slice(end));
    setPickerOpen(false);
    el.focus();
  };
const handleSticker = (sticker) => {
  onSendSticker(sticker);
  setPickerOpen(false);
};
  const modeLabel = editing
    ? "Đang chỉnh sửa tin nhắn"
    : mode
    ? `Đang trả lời @${users[mode.message.authorId]?.name ?? "Ẩn danh"}`
    : null;

  return (
    <div className="composer">
      {(mode || attachment) && (
        <div className="composer__bar">
          {mode && (
            <div className="composer__mode">
              <CornerDownLeft size={15} strokeWidth={1.6} />
              <span>{modeLabel}</span>
              <button className="composer__small" aria-label="Hủy" onClick={onCancelMode}>
                <X size={14} strokeWidth={1.6} />
              </button>
            </div>
          )}

          {attachment && (
            <div className="composer__file">
              <img src={attachment.url} alt="" />
              <span>{attachment.name}</span>
              <button className="composer__small" aria-label="Bỏ ảnh" onClick={removeAttachment}>
                <X size={14} strokeWidth={1.6} />
              </button>
            </div>
          )}
        </div>
      )}

      <div className="composer__row">
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={handleFile} />

        <button
          className="composer__icon"
          aria-label="Đính kèm ảnh"
          disabled={editing}
          onClick={() => fileRef.current?.click()}
        >
          <Plus size={19} strokeWidth={1.6} />
        </button>

        <textarea
          ref={textareaRef}
          className="composer__input"
          rows={1}
          maxLength={2000}
          placeholder={`Nhắn tin tới #${channelName}`}
          aria-label="Soạn tin nhắn"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
        />

        <div className="composer__actions">
          <button className="composer__icon" aria-label="GIF" disabled>
            GIF
          </button>

          <div className="composer__emoji" ref={emojiRef}>
            <button
              className="composer__icon"
              aria-label="Chọn emoji"
              aria-expanded={pickerOpen}
              onClick={() => setPickerOpen((open) => !open)}
            >
              <Smile size={18} strokeWidth={1.6} />
            </button>
{pickerOpen && (
  <ExpressionPicker
    className="expression-picker--composer"
    canSendSticker={!editing}
    onPickEmoji={insertEmoji}
    onPickSticker={handleSticker}
  />
)}          </div>

          <button className="composer__send" disabled={!canSend} onClick={submit}>
            {editing ? "Lưu" : "Gửi"}
            <SendHorizontal size={14} strokeWidth={1.8} />
          </button>
        </div>
      </div>
    </div>
  );
}