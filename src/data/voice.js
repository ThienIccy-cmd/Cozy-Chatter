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

export const MAX_USER_VOLUME = 200;
