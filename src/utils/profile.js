export const profileHandle = (name) =>
  `@${name.trim().normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/\s+/g, "")}`;
