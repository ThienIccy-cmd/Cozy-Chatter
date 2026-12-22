export const servers = [
  { id: "home", name: "Tin nhắn trực tiếp", icon: "dm", unread: false, mentions: 0 },
  { id: "mono", name: "Mono", icon: "home", unread: false, mentions: 0 },
];

export const currentUser = {
  id: "buddy",
  name: "Buddy",
  initial: "B",
  status: "Trực tuyến",
  role: "admin",
  presence: "online",
  bio: "Chủ dự án, đang dựng bản Discord nhẹ.",
  joinedAt: "2024-05-20",
};

export const users = {
  system: { id: "system", name: "Cozy Chatter", initial: "C", presence: "online" },
  admin: { id: "admin", name: "Admin Nova", initial: "A", role: "admin", presence: "online" },
  minh: { id: "minh", name: "Minh", initial: "M", role: "mod", presence: "idle" },
  linh: { id: "linh", name: "Linh", initial: "L", role: "mod", presence: "dnd" },
  khoa: { id: "khoa", name: "Khoa", initial: "K", role: "member", presence: "online" },
  thao: { id: "thao", name: "Thảo", initial: "T", role: "member", presence: "online" },
  buddy: currentUser,
  huy: { id: "huy", name: "Huy", initial: "H", role: "member", presence: "offline" },
  phuc: { id: "phuc", name: "Phúc", initial: "P", role: "member", presence: "offline" },
};
// "system" only writes automatic messages (e.g. the welcome post); it is not a person in the server
export const members = Object.values(users).filter((user) => user.id !== "system");
export const currentChannel = {
  id: "general",
  name: "general",
  topic: "Nơi cả team chia sẻ ý tưởng, cập nhật và quyết định nhanh",
};

const minutesAgo = (n) => Date.now() - n * 60 * 1000;

// Starter messages so you can see the layout. Set to [] for an empty channel.
export const initialMessages = [
  {
    id: "m1",
    authorId: "minh",
    text: "Chào mọi người, mình vừa dựng xong cột server và cột kênh.",
    createdAt: minutesAgo(50),
    reactions: [{ emoji: "👍", userIds: ["linh", "admin"] }],
  },
  {
    id: "m2",
    authorId: "minh",
    text: "Phần chat sẽ làm tiếp theo, ai thấy spacing chưa ổn thì nói mình nhé.",
    createdAt: minutesAgo(49),
    reactions: [],
  },
  {
    id: "m3",
    authorId: "linh",
    text: "**Ổn rồi**, nhờ @Admin kiểm tra thêm token `glass.message.input` trước khi khóa layout.",
    createdAt: minutesAgo(30),
    editedAt: minutesAgo(29),
    replyToId: "m2",
    reactions: [{ emoji: "🔥", userIds: ["minh"] }],
  },
];

// Messages from this id onward show the "MỚI" divider
export const initialUnreadId = "m3";