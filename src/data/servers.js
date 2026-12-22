// Server templates for the "create server" wizard. `icon` is resolved to a lucide icon in the wizard.
export const SERVER_TEMPLATES = [
  {
    id: "blank",
    label: "Tự tạo",
    description: "Bắt đầu gọn nhẹ rồi tự thêm kênh theo ý bạn.",
    icon: "sparkles",
    accent: "#6366f1",
    channels: [
      { name: "general", kind: "text", topic: "Nơi trò chuyện chung" },
      { name: "Phòng chung", kind: "voice" },
    ],
  },
  {
    id: "community",
    label: "Cộng đồng chung",
    description: "Dành cho nhóm lớn và trò chuyện tự do.",
    icon: "users",
    accent: "#0ea5e9",
    channels: [
      { name: "general", kind: "text", topic: "Nơi mọi người trò chuyện tự do" },
      { name: "thông-báo", kind: "text", topic: "Tin tức và cập nhật của server" },
      { name: "giới-thiệu", kind: "text", topic: "Chào bạn mới và nói đôi lời về bản thân" },
      { name: "Phòng chung", kind: "voice" },
    ],
  },
  {
    id: "study",
    label: "Nhóm học tập / Dự án",
    description: "Quản lý công việc và chia sẻ tài liệu.",
    icon: "book",
    accent: "#10b981",
    channels: [
      { name: "general", kind: "text", topic: "Trao đổi nhanh trong nhóm" },
      { name: "tài-liệu", kind: "text", topic: "Chia sẻ tài liệu và liên kết hữu ích" },
      { name: "bài-tập", kind: "text", topic: "Theo dõi công việc và hạn nộp" },
      { name: "Phòng học nhóm", kind: "voice" },
    ],
  },
  {
    id: "gaming",
    label: "Game & Esports",
    description: "Tìm đồng đội, khoe khoảnh khắc và lên kèo.",
    icon: "gamepad",
    accent: "#ef4444",
    channels: [
      { name: "general", kind: "text", topic: "Chuyện game, chuyện đời" },
      { name: "tìm-đồng-đội", kind: "text", topic: "Rủ nhau lên kèo" },
      { name: "khoảnh-khắc", kind: "text", topic: "Clip và ảnh highlight" },
      { name: "Phòng đấu 1", kind: "voice" },
      { name: "Phòng đấu 2", kind: "voice" },
    ],
  },
  {
    id: "club",
    label: "Câu lạc bộ / Sở thích",
    description: "Cho nhóm cùng đam mê, có sự kiện và buổi gặp mặt.",
    icon: "party",
    accent: "#f59e0b",
    channels: [
      { name: "general", kind: "text", topic: "Trò chuyện của câu lạc bộ" },
      { name: "sự-kiện", kind: "text", topic: "Lịch sinh hoạt và buổi gặp mặt" },
      { name: "chia-sẻ", kind: "text", topic: "Ảnh, link và câu chuyện thú vị" },
      { name: "Phòng gặp gỡ", kind: "voice" },
    ],
  },
  {
    id: "work",
    label: "Nhóm làm việc",
    description: "Thông báo, công việc và họp nhóm gọn gàng.",
    icon: "briefcase",
    accent: "#64748b",
    channels: [
      { name: "general", kind: "text", topic: "Trao đổi chung của cả nhóm" },
      { name: "thông-báo", kind: "text", topic: "Thông báo quan trọng" },
      { name: "công-việc", kind: "text", topic: "Giao việc và theo dõi tiến độ" },
      { name: "Họp nhóm", kind: "voice" },
    ],
  },
  {
    id: "creative",
    label: "Sáng tạo & Nghệ thuật",
    description: "Khoe tác phẩm, xin góp ý và vẽ cùng nhau.",
    icon: "palette",
    accent: "#ec4899",
    channels: [
      { name: "general", kind: "text", topic: "Trò chuyện về sáng tạo" },
      { name: "tác-phẩm", kind: "text", topic: "Khoe sản phẩm của bạn" },
      { name: "góp-ý", kind: "text", topic: "Xin và cho nhận xét" },
      { name: "Phòng vẽ chung", kind: "voice" },
    ],
  },
];

// Colours for a server without a picture (its icon shows the first letter on this colour)
export const SERVER_ACCENTS = ["#6366f1", "#0ea5e9", "#10b981", "#f59e0b", "#ef4444", "#ec4899", "#8b5cf6", "#64748b"];

export const MAX_CHANNELS = 12;
export const NAME_MAX = 40;
export const DESCRIPTION_MAX = 120;

// What "who is this server for" turns on by default; every value can still be changed afterwards
export const PURPOSE_DEFAULTS = {
  friends: { privacy: "invite", requireVerified: false, defaultNotifications: "all" },
  community: { privacy: "public", requireVerified: true, defaultNotifications: "mentions" },
};

// Fallback for servers created before these settings existed
export const SERVER_DEFAULTS = { description: "", accent: "#6366f1", privacy: "invite", requireVerified: false, defaultNotifications: "mentions" };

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

export const PERMISSIONS = [
  { id: "view", label: "Xem channel" },
  { id: "channels", label: "Quản lý channel & topic" },
  { id: "invite", label: "Mời thành viên mới" },
  { id: "pin", label: "Ghim & quản lý tin nhắn" },
  { id: "moderate", label: "Kick / Ban thành viên" },
  { id: "admin", label: "Quản trị máy chủ — Administrator" },
];

// Colours offered for a role name (null = no colour, the normal text colour)
export const ROLE_COLORS = [null, "#f87171", "#fb923c", "#fbbf24", "#4ade80", "#2dd4bf", "#60a5fa", "#a78bfa", "#f472b6"];

function hashString(text) {
  let hash = 2166136261;
  for (const char of text) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

// Every invite code a server of yours can currently have (see the invite dialog)
export function knownInviteCodes(serverId) {
  return INVITE_EXPIRY.map((option) => inviteCode(`${serverId}:${option.id}`));
}

// With no backend, an invite "resolves" to a made-up but stable server, so the same code always shows the same preview
const PREVIEW_NAMES = ["Studio Dev", "Góc Chill", "Team Thiết Kế", "Học Cùng Nhau", "Đội Hình Rank", "Nhạc & Cà Phê", "Lập Trình Viên VN", "Xưởng Sáng Tạo"];
const PREVIEW_TEXTS = [
  "Nơi anh em dev chia sẻ và hỏi đáp mỗi ngày.",
  "Ngồi chơi, nghe nhạc và tâm sự cuối ngày.",
  "Cùng nhau luyện tập, giữ lửa và tiến bộ.",
  "Cộng đồng thân thiện, luôn chào đón người mới.",
];

export function invitePreview(code) {
  const hash = hashString(code);
  const members = 24 + (hash % 1400);
  return {
    code,
    name: PREVIEW_NAMES[hash % PREVIEW_NAMES.length],
    description: PREVIEW_TEXTS[(hash >> 3) % PREVIEW_TEXTS.length],
    accent: SERVER_ACCENTS[(hash >> 5) % SERVER_ACCENTS.length],
    members,
    online: Math.max(3, Math.round(members * (0.12 + ((hash >> 7) % 20) / 100))),
  };
}
