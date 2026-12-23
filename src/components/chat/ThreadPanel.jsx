import { useEffect, useMemo, useState } from "react";
import { Send, X } from "lucide-react";
import MessageItem from "./MessageItem";
import "./ThreadPanel.css";

const snippet = (message) =>
  message.text || (message.attachment ? "Tệp đính kèm" : message.sticker ? "Sticker" : "Tin nhắn");

export default function ThreadPanel({ rootMessages, rootId, messages, actions, onSelectRoot, onSend, onClose }) {
  const [text, setText] = useState("");
  const byId = useMemo(() => new Map(messages.map((message) => [message.id, message])), [messages]);
  const root = byId.get(rootId);
  const replies = useMemo(
    () => messages.filter((message) => message.replyToId === rootId),
    [messages, rootId],
  );

  useEffect(() => setText(""), [rootId]);

  const submit = (event) => {
    event.preventDefault();
    const value = text.trim();
    if (!value || !root) return;
    onSend(value);
    setText("");
  };

  return (
    <aside className="thread-panel" aria-label="Luồng">
      <header className="thread-panel__header">
        <div>
          <strong>Luồng</strong>
          {rootMessages.length > 0 && <span>{rootMessages.length} luồng</span>}
        </div>
        <button type="button" aria-label="Đóng luồng" onClick={onClose}>
          <X size={18} strokeWidth={1.7} />
        </button>
      </header>

      {root ? (
        <>
          {rootMessages.length > 1 && (
            <label className="thread-panel__selector">
              <span>Luồng đang xem</span>
              <select value={rootId} onChange={(event) => onSelectRoot(event.target.value)}>
                {rootMessages.map((message) => (
                  <option key={message.id} value={message.id}>{snippet(message)}</option>
                ))}
              </select>
            </label>
          )}

          <div className="thread-panel__messages">
            <MessageItem message={root} grouped={false} {...actions} />
            {replies.map((message) => (
              <MessageItem
                key={message.id}
                message={message}
                replyTarget={root}
                grouped={false}
                {...actions}
              />
            ))}
          </div>

          <form className="thread-panel__composer" onSubmit={submit}>
            <textarea
              value={text}
              rows={2}
              placeholder="Phản hồi trong luồng"
              aria-label="Phản hồi trong luồng"
              onChange={(event) => setText(event.target.value)}
            />
            <button type="submit" aria-label="Gửi phản hồi" disabled={!text.trim()}>
              <Send size={17} strokeWidth={1.7} />
            </button>
          </form>
        </>
      ) : (
        <div className="thread-panel__empty">
          <strong>Chưa có luồng</strong>
          <span>Trả lời một tin nhắn để bắt đầu luồng mới.</span>
        </div>
      )}
    </aside>
  );
}
