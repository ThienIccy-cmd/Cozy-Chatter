// Server templates used by the "create server" dialog
export const SERVER_TEMPLATES = [
  {
    id: "community",
    label: "Cộng đồng chung",
    description: "Dành cho nhóm lớn và trò chuyện tự do.",
    channels: [
      { name: "general", kind: "text", topic: "Nơi mọi người trò chuyện tự do" },
      { name: "thông-báo", kind: "text", topic: "Tin tức và cập nhật của server" },
      { name: "Phòng chung", kind: "voice" },
    ],
  },
  {
    id: "study",
    label: "Nhóm học tập / Dự án",
    description: "Quản lý công việc và chia sẻ tài liệu.",
    channels: [
      { name: "general", kind: "text", topic: "Trao đổi nhanh trong nhóm" },
      { name: "tài-liệu", kind: "text", topic: "Chia sẻ tài liệu và liên kết hữu ích" },
      { name: "bài-tập", kind: "text", topic: "Theo dõi công việc và hạn nộp" },
      { name: "Phòng học nhóm", kind: "voice" },
    ],
  },
];

// "Zalo-style" slug: lowercase, spaces become dashes, only letters / digits / dashes
export function slugifyChannelName(raw) {
  return raw
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\p{L}\p{N}_-]/gu, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 40);
}

// Deterministic fake invite code, e.g. "k3f-9xa-02b"
export function inviteCode(seed) {
  let hash = 2166136261;
  for (const char of seed) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  const text = (hash >>> 0).toString(36).padStart(9, "x").slice(0, 9);
  return `${text.slice(0, 3)}-${text.slice(3, 6)}-${text.slice(6, 9)}`;
}

// Accepts "cozychatter.gg/abc-def-ghi", a full https:// link, or just the code
export function parseInviteCode(input) {
  const match = input.trim().match(/(?:^|\/)([A-Za-z0-9][A-Za-z0-9-]{3,})\/?$/);
  return match ? match[1] : null;
}

export const INVITE_EXPIRY = [
  { id: "30m", label: "30 phút" },
  { id: "1h", label: "1 giờ" },
  { id: "1d", label: "1 ngày" },
  { id: "7d", label: "7 ngày" },
  { id: "never", label: "Không bao giờ" },
];
