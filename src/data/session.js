export const currentUser = {};
export const users = {};
export const members = [];

export function setSessionUser(profile) {
  Object.assign(currentUser, profile);
}

export function setSessionUsers(profiles) {
  Object.keys(users).forEach((id) => delete users[id]);
  Object.assign(users, profiles);
}

export function setSessionMembers(profiles) {
  members.splice(0, members.length, ...profiles);
}
