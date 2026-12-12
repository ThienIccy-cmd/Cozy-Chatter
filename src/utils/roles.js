export const ROLES = ["admin", "mod", "member"];
export const ROLE_LABEL = { admin: "Admin", mod: "Mod", member: "Thành viên" };

const RANK = { member: 0, mod: 1, admin: 2 };

// You can only manage people ranked below you, never yourself
export function canManage(actor, target) {
  if (!actor || actor.id === target.id) return false;
  return RANK[actor.role] > RANK[target.role];
}

export function canChangeRole(actor) {
  return actor?.role === "admin";
}