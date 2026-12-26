import { currentUser } from "../data/session";
import { requireSupabase } from "./supabase";

const MAX_BYTES = 10 * 1024 * 1024;

// The composer holds a blob: link that only works on this computer. Upload the file and
// return the attachment with a link everyone can open.
export async function uploadAttachment(attachment) {
  if (!attachment?.url?.startsWith("blob:")) return attachment ?? null;
  if (attachment.size > MAX_BYTES) throw new Error("Tệp lớn hơn 10 MB.");

  const bucket = requireSupabase().storage.from("attachments");
  const file = await (await fetch(attachment.url)).blob();
  const extension = attachment.name.match(/\.[a-z0-9]{1,8}$/i)?.[0].toLowerCase() ?? "";
  const path = `${currentUser.id}/${crypto.randomUUID()}${extension}`;
  const { error } = await bucket.upload(path, file, {
    contentType: attachment.type || "application/octet-stream",
  });
  if (error) throw error;

  // Other files are served as downloads so the app window never navigates to them
  const isMedia = /^(image|video)\//.test(attachment.type);
  const { data } = bucket.getPublicUrl(path, isMedia ? undefined : { download: attachment.name });
  return { ...attachment, url: data.publicUrl };
}
