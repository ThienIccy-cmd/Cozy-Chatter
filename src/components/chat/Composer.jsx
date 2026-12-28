import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CornerDownLeft, FileText, Plus, SendHorizontal, Smile, X } from "lucide-react";
import { members, users } from "../../data/session";
import { useDismiss } from "../../hooks/useDismiss";
import { ROLE_LABEL, ROLES } from "../../utils/roles";
import ExpressionPicker from "./ExpressionPicker";
import GifPicker from "./GifPicker";
import "./Composer.css";
import TypingIndicator from "./TypingIndicator";
import { useTyping } from "../../hooks/useTyping";
import { AvatarPhoto } from "../common/Avatar";

export default function Composer({ roomId, channelName, mode, onSubmit, onSendSticker, onCancelMode }) {
  const [draft, setDraft] = useState("");
  const { typingIds, sendTyping } = useTyping(roomId);
  const [attachment, setAttachment] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [gifOpen, setGifOpen] = useState(false);
  const [mention, setMention] = useState(null);
  const [mentionIndex, setMentionIndex] = useState(0);

  const textareaRef = useRef(null);
  const fileRef = useRef(null);
  const emojiRef = useRef(null);
  const gifRef = useRef(null);
  const mentionRef = useRef(null);
  const previousModeType = useRef(null);

  useDismiss(emojiRef, pickerOpen, () => setPickerOpen(false));
  useDismiss(gifRef, gifOpen, () => setGifOpen(false));
  useDismiss(mentionRef, Boolean(mention), () => setMention(null));

  const findMention = (text, caret) => {
    const beforeCaret = text.slice(0, caret);
    const match = beforeCaret.match(/(?:^|[\s([{"'])@([\p{L}\p{N}_.-]*)$/u);
    return match ? { start: caret - match[0].length + match[0].lastIndexOf("@"), query: match[1] } : null;
  };

  const mentionQuery = mention?.query.toLocaleLowerCase("vi") ?? "";
  const mentionOptions = mention
    ? [
      ...ROLES
        .filter((role) => `${ROLE_LABEL[role]} ${role}`.toLocaleLowerCase("vi").includes(mentionQuery))
        .map((role) => ({
          kind: "role",
          id: role,
          name: ROLE_LABEL[role],
          count: members.filter((user) => user.role === role).length,
        })),
      ...members
        .filter((user) =>
          `${user.name} ${user.id}`.toLocaleLowerCase("vi").includes(mentionQuery),
        )
        .map((user) => ({ kind: "member", ...user })),
    ].slice(0, 6)
    : [];
  const mentionOpen = mentionOptions.length > 0;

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

  useEffect(() => {
    const handleMention = (event) => {
      const el = textareaRef.current;
      const caret = el?.selectionStart ?? draft.length;
      const inserted = `@${event.detail.split(/\s+/)[0]} `;
      setDraft((current) => current.slice(0, caret) + inserted + current.slice(caret));
      requestAnimationFrame(() => {
        el?.focus();
        el?.setSelectionRange(caret + inserted.length, caret + inserted.length);
      });
    };
    window.addEventListener("composer-mention", handleMention);
    return () => window.removeEventListener("composer-mention", handleMention);
  }, [draft.length]);

  const editing = mode?.type === "edit";
  const canSend = draft.trim().length > 0 || (Boolean(attachment) && !editing);

  const submit = () => {
    if (!canSend) return;
    sendTyping(false);
    onSubmit({ text: draft.trim(), attachment });
    setDraft("");
    setAttachment(null);
  };

  const handleKeyDown = (event) => {
    if (mentionOpen) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setMentionIndex((index) => (index + 1) % mentionOptions.length);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setMentionIndex((index) => (index - 1 + mentionOptions.length) % mentionOptions.length);
        return;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        event.preventDefault();
        insertMention(mentionOptions[mentionIndex]);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setMention(null);
        return;
      }
    }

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
    setAttachment({
      name: file.name,
      url: URL.createObjectURL(file),
      type: file.type,
      size: file.size,
    });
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

  const insertGif = (gif) => {
    onSubmit({ text: "", attachment: gif });
    setGifOpen(false);
  };

  const updateMention = (text, caret) => {
    setMention(findMention(text, caret));
    setMentionIndex(0);
  };

  const insertMention = (option) => {
    const el = textareaRef.current;
    const caret = el.selectionStart ?? draft.length;
    const start = mention?.start ?? caret;
    const inserted = option.kind === "role"
      ? `@${option.id} `
      : `@${option.name.split(/\s+/)[0]} `;
    const nextDraft = draft.slice(0, start) + inserted + draft.slice(caret);
    setDraft(nextDraft);
    setMention(null);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + inserted.length, start + inserted.length);
    });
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
      <TypingIndicator ids={typingIds} />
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
              {attachment.type?.startsWith("image/") || !attachment.type ? (
                <img src={attachment.url} alt="" loading="lazy" decoding="async" />
              ) : attachment.type.startsWith("video/") ? (
                <video src={attachment.url} muted preload="metadata" />
              ) : (
                <FileText size={18} strokeWidth={1.7} aria-hidden="true" />
              )}
              <span>{attachment.name}</span>
              <button className="composer__small" aria-label="Bỏ tệp" onClick={removeAttachment}>
                <X size={14} strokeWidth={1.6} />
              </button>
            </div>
          )}
        </div>
      )}

      <div className="composer__row">
        <input
          ref={fileRef}
          type="file"
          accept="image/*,video/*,.pdf,.txt,.zip,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
          hidden
          onChange={handleFile}
        />

        <button
          className="composer__icon"
          aria-label="Đính kèm tệp"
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
          aria-autocomplete="list"
          aria-controls={mentionOpen ? "composer-mentions" : undefined}
          aria-expanded={mentionOpen || undefined}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            if (!editing) sendTyping(event.target.value.trim().length > 0);
            updateMention(event.target.value, event.target.selectionStart);
          }}
          onKeyDown={handleKeyDown}
          onClick={(event) => updateMention(draft, event.currentTarget.selectionStart)}
          onKeyUp={(event) => {
            if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
              updateMention(draft, event.currentTarget.selectionStart);
            }
          }}
        />

        <div className="composer__actions">
          <button
            className="composer__icon"
            aria-label="Đính kèm GIF"
            disabled={editing}
            onClick={() => setGifOpen((open) => !open)}
          >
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

      {gifOpen && (
        <div className="composer__gif" ref={gifRef}>
          <GifPicker onPick={insertGif} />
        </div>
      )}

      {mentionOpen && (
        <div
          id="composer-mentions"
          className="composer__mentions"
          ref={mentionRef}
          role="listbox"
          aria-label="Gợi ý nhắc người dùng"
        >
          {mentionOptions.map((option, index) => (
            <button
              type="button"
              role="option"
              aria-selected={index === mentionIndex}
              className="composer__mention"
              data-selected={index === mentionIndex || undefined}
              key={`${option.kind}-${option.id}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => insertMention(option)}
            >
              <span className="composer__mention-avatar" aria-hidden="true">
                {option.kind === "role" ? option.name[0] : <AvatarPhoto user={option} />}
              </span>
              <span>
                <strong>{option.name}</strong>
                <small>
                  {option.kind === "role"
                    ? `@${option.id} · ${option.count} thành viên`
                    : `@${option.name.split(/\s+/)[0]}`}
                </small>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}