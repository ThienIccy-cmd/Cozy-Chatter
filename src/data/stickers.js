const files = import.meta.glob("../assets/stickers/*/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});

const packs = {};

for (const [path, url] of Object.entries(files)) {
  const [, packId, fileName] = path.match(/stickers\/([^/]+)\/([^/]+)\.webp$/);
  const sticker = { id: `${packId}/${fileName}`, name: fileName.replace(/[-_]/g, " "), url };
  (packs[packId] ??= []).push(sticker);
}

export const stickerPacks = Object.entries(packs).map(([id, stickers]) => ({
  id,
  name: id.replace(/[-_]/g, " "),
  icon: stickers[0].url,
  stickers,
}));