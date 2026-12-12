export const GROUP_WINDOW = 5 * 60 * 1000; // messages within 5 min from the same author are grouped
const DAY = 24 * 60 * 60 * 1000;

export function isSameDay(a, b) {
  const x = new Date(a);
  const y = new Date(b);
  return (
    x.getFullYear() === y.getFullYear() &&
    x.getMonth() === y.getMonth() &&
    x.getDate() === y.getDate()
  );
}

export function formatTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

export function formatDay(timestamp) {
  const date = new Date(timestamp);
  const label = `${date.getDate()} tháng ${date.getMonth() + 1}`;
  const now = Date.now();

  if (isSameDay(timestamp, now)) return `Hôm nay, ${label}`;
  if (isSameDay(timestamp, now - DAY)) return `Hôm qua, ${label}`;
  return date.getFullYear() === new Date().getFullYear()
    ? label
    : `${label}, ${date.getFullYear()}`;
}

export function formatDate(value) {
  if (!value) return "—";
  return new Date(`${value}T00:00:00`).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}