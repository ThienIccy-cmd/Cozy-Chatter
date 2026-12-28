import { memo, useEffect, useRef, useState } from "react";
import { Bookmark, CircleAlert, Clock, Copy, CornerDownLeft, CornerUpLeft, Download, ExternalLink, FileText, Pencil, Pin, Play, SmilePlus, Trash2 } from "lucide-react";
import { currentUser, users } from "../../data/session";
import { formatTime } from "../../utils/time";
import { useDismiss } from "../../hooks/useDismiss";
import { useOverlay } from "../../overlays/OverlayProvider";
import EmojiPicker from "./EmojiPicker";
import MessageText from "./MessageText";
import "./MessageItem.css";
import { AvatarPhoto } from "../common/Avatar";
import GifImage, { isGif } from "./GifImage";

const UNKNOWN_USER = { name: "Ẩn danh", initial: "?" };
const stripMarkup = (text) => text.replace(/[*`]/g, "");
const URL_RE = /https?:\/\/[^\s]+/i;
const VIDEO_RE = /\.(mp4|webm|ogg)(?:[?#]|$)/i;

const getPreviewUrl = (text) => text?.match(URL_RE)?.[0]?.replace(/[),.!?]+$/, "");

const getGitHubRepo = (url) => {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== "github.com") return null;
    const [owner, repo] = parsed.pathname.split("/").filter(Boolean);
    return owner && repo ? { owner, repo } : null;
  } catch {
    return null;
  }
};

const getYouTubeId = (url) => {
  try {
    const parsed = new URL(url);
    if (parsed.hostname === "youtu.be") return parsed.pathname.slice(1).split("/")[0] || null;
    if (!["youtube.com", "www.youtube.com", "m.youtube.com"].includes(parsed.hostname)) return null;
    if (parsed.pathname === "/watch") return parsed.searchParams.get("v");
    if (parsed.pathname.startsWith("/shorts/")) return parsed.pathname.split("/")[2] || null;
    return null;
  } catch {
    return null;
  }
};

const getUrlLabel = (url) => {
  try {
    const parsed = new URL(url);
    return { host: parsed.hostname, path: parsed.pathname === "/" ? "" : parsed.pathname };
  } catch {
    return { host: url, path: "" };
  }
};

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
  flash,
  onReply,
  onEdit,
  onDelete,
  onReact,
  onPin,
  onRetry,
  onDiscard,
}) {
  const { toast, showContextMenu, showLightbox } = useOverlay();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [previewMeta, setPreviewMeta] = useState(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const reactRef = useRef(null);
  useDismiss(reactRef, pickerOpen, () => setPickerOpen(false));

  const author = users[message.authorId] ?? UNKNOWN_USER;
  const own = message.authorId === currentUser.id;
  const replyAuthor = replyTarget ? users[replyTarget.authorId] ?? UNKNOWN_USER : null;

  const sending = message.status === "sending";
  const failed = message.status === "failed";
  const previewUrl = getPreviewUrl(message.text);
  const previewLabel = previewUrl ? getUrlLabel(previewUrl) : null;
  const youtubeId = previewUrl ? getYouTubeId(previewUrl) : null;
  const attachmentIsVideo = message.attachment?.type?.startsWith("video/");
  const attachmentIsImage = !message.attachment?.type || message.attachment.type.startsWith("image/");

  useEffect(() => {
    setPreviewPlaying(false);
    const repo = previewUrl ? getGitHubRepo(previewUrl) : null;
    const youtubeId = previewUrl ? getYouTubeId(previewUrl) : null;
    if (!repo && !youtubeId) {
      setPreviewMeta(null);
      return undefined;
    }

    const controller = new AbortController();
    setPreviewMeta(null);
    const endpoint = repo
      ? `https://api.github.com/repos/${repo.owner}/${repo.repo}`
      : `https://www.youtube.com/oembed?url=${encodeURIComponent(previewUrl)}&format=json`;
    fetch(endpoint, {
      signal: controller.signal,
      headers: repo ? { Accept: "application/vnd.github+json" } : undefined,
    })
      .then((response) => {
        if (!response.ok) throw new Error("GitHub preview unavailable");
        return response.json();
      })
      .then((data) => {
        setPreviewMeta(repo ? {
          kind: "github",
          title: data.full_name,
          description: data.description,
          image: data.owner?.avatar_url,
          stars: data.stargazers_count,
        } : {
          kind: "youtube",
          title: data.title,
          description: data.author_name,
          image: `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) setPreviewMeta(null);
      });

    return () => controller.abort();
  }, [previewUrl]);

  const handleContextMenu = (event) => {
    // A message that is not delivered yet only offers what makes sense for it
    if (sending) return;
    if (failed) {
      showContextMenu(event, [
        { label: "Thử lại", icon: CornerUpLeft, onSelect: () => onRetry(message.id) },
        { divider: true },
        { label: "Xóa tin nhắn", icon: Trash2, danger: true, onSelect: () => onDiscard(message.id) },
      ]);
      return;
    }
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
      id={`msg-${message.id}`}
      data-flash={flash || undefined}
      onContextMenu={handleContextMenu}
      data-grouped={grouped || undefined}
      data-picker-open={pickerOpen || undefined}
      data-status={message.status}
    >
      {message.replyToId &&
        (replyTarget ? (
          <div className="message__reply">
            <CornerDownLeft size={15} strokeWidth={1.6} />
            <span className="message__reply-avatar"><AvatarPhoto user={replyAuthor} /></span>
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
            <AvatarPhoto user={author} />
          </div>
        )}

        <div className="message__body">
          {!grouped && (
            <header className="message__meta">
              <span className="message__author" data-role={author.role}>{author.name}</span>
              <time className="message__time" dateTime={new Date(message.createdAt).toISOString()}>
                {formatTime(message.createdAt)}
              </time>
              {message.pinned && <Pin className="message__pin" size={12} strokeWidth={1.8} />}
              {sending && <span className="message__status">Đang gửi...</span>}
            </header>
          )}

          {message.text && (
            <div className="message__text">
              <MessageText text={message.text} />
              {message.editedAt && <span className="message__edited">(đã chỉnh sửa)</span>}
              {sending && <Clock className="message__clock" size={13} strokeWidth={1.8} aria-label="Đang gửi" />}
            </div>
          )}

          {previewUrl && youtubeId && previewPlaying ? (
            <iframe
              className="message__youtube"
              src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1`}
              title={previewMeta?.title || "YouTube video"}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : previewUrl && (
            VIDEO_RE.test(previewUrl) ? (
              <video className="message__video" src={previewUrl} controls preload="metadata" />
            ) : (
              youtubeId ? (
                <button
                  className="message__youtube-preview"
                  type="button"
                  onClick={() => setPreviewPlaying(true)}
                  aria-label={`Phát ${previewMeta?.title || "video YouTube"}`}
                >
                  <img
                    src={previewMeta?.image || `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                  <span className="message__youtube-play">
                    <Play size={28} fill="currentColor" strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  <span className="message__youtube-caption">
                    <strong>{previewMeta?.title || "YouTube"}</strong>
                    <small>{previewMeta?.description || "YouTube · Video"}</small>
                  </span>
                </button>
              ) : (
                <a
                  className="message__link-preview"
                  href={previewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                {previewMeta?.image || youtubeId ? (
                  <img
                    className={
                      youtubeId
                        ? "message__link-preview-thumb"
                        : "message__link-preview-avatar"
                    }
                    src={previewMeta?.image || `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <ExternalLink size={16} strokeWidth={1.7} aria-hidden="true" />
                )}
                <span>
                  <strong>{previewMeta?.title || previewLabel.host}</strong>
                  <small>
                    {previewMeta?.description ||
                      (youtubeId ? "YouTube · Video" : previewLabel.path || previewUrl)}
                  </small>
                </span>
                  {previewMeta?.stars !== undefined && (
                    <em className="message__link-preview-stars">★ {previewMeta.stars}</em>
                  )}
                </a>
              )
            )
          )}
          {message.sticker && (
            isGif(message.sticker.url) ? (
              <GifImage key={message.sticker.url} className="message__sticker" src={message.sticker.url} alt={message.sticker.name} />
            ) : (
              <img className="message__sticker" src={message.sticker.url} alt={message.sticker.name} loading="lazy" decoding="async" />
            )
          )}
          {message.attachment && attachmentIsImage && (
            <button
              className="message__image-button"
              type="button"
              aria-label={`Xem ảnh ${message.attachment.name}`}
              onClick={() => showLightbox(message.attachment)}
            >
              {isGif(message.attachment.url, message.attachment.type) ? (
                <GifImage key={message.attachment.url} className="message__image" src={message.attachment.url} alt={message.attachment.name} />
              ) : (
                <img className="message__image" src={message.attachment.url} alt={message.attachment.name} loading="lazy" decoding="async" />
              )}
            </button>
          )}

          {message.attachment && attachmentIsVideo && (
            <video
              className="message__video"
              src={message.attachment.url}
              controls
              preload="metadata"
              aria-label={`Video ${message.attachment.name}`}
            />
          )}

          {message.attachment && !attachmentIsImage && !attachmentIsVideo && (
            <a
              className="message__file"
              href={message.attachment.url}
              download={message.attachment.name}
            >
              <FileText size={18} strokeWidth={1.7} aria-hidden="true" />
              <span>
                <strong>{message.attachment.name}</strong>
                <small>{message.attachment.size ? `${Math.ceil(message.attachment.size / 1024)} KB` : "Tệp đính kèm"}</small>
              </span>
              <Download size={15} strokeWidth={1.7} aria-hidden="true" />
            </a>
          )}

          {failed && (
            <div className="message__failure" role="alert">
              <CircleAlert size={14} strokeWidth={1.8} aria-hidden="true" />
              <span>Gửi tin nhắn thất bại.</span>
              <button type="button" onClick={() => onRetry(message.id)}>Thử lại</button>
              <button type="button" onClick={() => onDiscard(message.id)}>Xóa</button>
            </div>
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

      {!message.status && (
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
      )}
    </article>
  );
});

export default MessageItem;