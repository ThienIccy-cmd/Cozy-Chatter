import "./Avatar.css";

// Drop <user-id>.png / .jpg / .webp into src/assets/avatars to use a photo;
// otherwise the avatar falls back to the user's initial.
const images = import.meta.glob("../../assets/avatars/*.{png,jpg,jpeg,webp}", {
  eager: true,
  import: "default",
});
const photoById = Object.fromEntries(
  Object.entries(images).map(([path, url]) => [
    path.split("/").pop().replace(/\.\w+$/, ""),
    url,
  ]),
);

export default function Avatar({ user, size = 32, dot = 10, status = true, dimmed = false }) {
  const photo = user.avatarUrl ?? photoById[user.id];

  return (
    <span
      className="avatar"
      style={{ "--size": `${size}px`, "--dot": `${dot}px` }}
      data-dimmed={dimmed || undefined}
    >
      <span className="avatar__face">
        {photo ? <img src={photo} alt="" draggable={false} loading="lazy" decoding="async" /> : user.initial}
      </span>
      {status && user.presence && (
        <span className="avatar__dot" data-presence={user.presence} aria-hidden="true" />
      )}
    </span>
  );
}
