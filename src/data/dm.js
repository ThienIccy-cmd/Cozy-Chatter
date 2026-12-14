import { currentUser } from "./mock";

const minutesAgo = (n) => Date.now() - n * 60 * 1000;

// People you can DM. Kept separate from the server member list on purpose:
// presence here is your own friend list, not a server role.
export const people = {
  [currentUser.id]: currentUser,
  minh: { id: "minh", name: "Minh", initial: "M", presence: "online", activity: "Đang chơi Figma" },
  khoa: { id: "khoa", name: "Khoa", initial: "K", presence: "online", activity: "Trực tuyến" },
  nam: { id: "nam", name: "Hoàng Nam", initial: "H", presence: "idle", activity: "Vắng mặt" },
  chi: { id: "chi", name: "Thùy Chi", initial: "T", presence: "offline", activity: "Ngoại tuyến" },
  bao: { id: "bao", name: "Quốc Bảo", initial: "Q", presence: "offline", activity: "Muốn kết bạn với bạn" },
  mai: { id: "mai", name: "Mai Anh", initial: "M", presence: "offline", activity: "Muốn kết bạn với bạn" },
};

// relation: "friend" | "pending" | "blocked"; direction only matters for pending
export const initialFriends = [
  { userId: "minh", relation: "friend" },
  { userId: "khoa", relation: "friend" },
  { userId: "nam", relation: "friend" },
  { userId: "chi", relation: "friend" },
  { userId: "bao", relation: "pending", direction: "incoming" },
  { userId: "mai", relation: "pending", direction: "incoming" },
];

// kind: "dm" (one person) | "group"
export const initialConversations = [
  { id: "dm-minh", kind: "dm", userId: "minh", unread: false, preview: "" },
  { id: "dm-nam", kind: "dm", userId: "nam", unread: true, preview: "Đã gửi một ảnh..." },
  { id: "team", kind: "group", name: "Team Dự Án", memberIds: ["minh", "khoa"], unread: false, preview: "" },
  { id: "dm-chi", kind: "dm", userId: "chi", unread: false, preview: "" },
];

// type "call" is a system event card (missed call, etc.)
export const initialDmMessages = {
  "dm-minh": [
    {
      id: "d1",
      authorId: "minh",
      text: "Chào bạn, bạn đã xem qua bản thiết kế layout mới cho phần Dashboard chưa? Tôi vừa cập nhật trên Figma rồi đấy.",
      createdAt: minutesAgo(14),
    },
    { id: "d2", type: "call", kind: "missed", createdAt: minutesAgo(12) },
    {
      id: "d3",
      authorId: currentUser.id,
      text: "Tôi thấy rồi, trông rất ổn! Phần Glassmorphism xử lý khá tinh tế. Tôi sẽ feedback chi tiết sau cuộc họp nhé.",
      createdAt: minutesAgo(9),
    },
    {
      id: "d4",
      authorId: "minh",
      text: "Ok, tuyệt vời. Mong nhận được phản hồi từ bạn!",
      createdAt: minutesAgo(8),
    },
  ],
  "dm-nam": [
    { id: "d5", authorId: "nam", text: "Mình gửi bạn ảnh mockup mới nhé.", createdAt: minutesAgo(40) },
  ],
  team: [
    { id: "d6", authorId: "khoa", text: "Tối nay họp lúc 8h nhé cả nhà.", createdAt: minutesAgo(120) },
    { id: "d7", authorId: "minh", text: "Ok, mình chuẩn bị bản demo.", createdAt: minutesAgo(118) },
  ],
  "dm-chi": [],
};
