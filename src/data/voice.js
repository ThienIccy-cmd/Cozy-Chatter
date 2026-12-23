import { currentUser, users } from "./session";

// People who can appear in a voice room. Guests have no account in the member list.
export const voicePeople = {
  [currentUser.id]: currentUser,
  minh: users.minh,
  thanh: { id: "thanh", name: "Thanh", initial: "T", presence: "online" },
  lan: { id: "lan", name: "Lan", initial: "L", presence: "online" },
};

export const findVoicePerson = (id) => voicePeople[id] ?? users[id];

// Who is already in a room when you join (thanh starts muted)
export const VOICE_SEED = [
  { id: "minh", muted: false },
  { id: "thanh", muted: true },
  { id: "lan", muted: false },
];

// Sources offered by the "share your screen" dialog.
// kind: "window" | "screen". icon is resolved to a lucide icon in the dialog.
export const SHARE_SOURCES = [
  { id: "vscode", kind: "window", icon: "code", title: "VS Code — discord-tauri" },
  { id: "chrome", kind: "window", icon: "browser", title: "Google Chrome — Figma" },
  { id: "terminal", kind: "window", icon: "terminal", title: "Terminal — Node Server" },
  { id: "notion", kind: "window", icon: "browser", title: "Notion — Kế hoạch tuần" },
  { id: "screen-1", kind: "screen", icon: "monitor", title: "Màn hình chính 1" },
  { id: "screen-2", kind: "screen", icon: "monitor", title: "Màn hình phụ 2" },
];

export const SHARE_QUALITIES = ["720p", "1080p"];
export const SHARE_FPS = [30, 60];
export const MAX_USER_VOLUME = 200;
