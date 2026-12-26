import { isPermissionGranted, requestPermission, sendNotification } from "@tauri-apps/plugin-notification";

// System notification, only while the app window is minimised or in the background
export async function notifyWhenAway(title, body) {
  if (document.hasFocus()) return;
  try {
    let granted = await isPermissionGranted();
    if (!granted) granted = (await requestPermission()) === "granted";
    if (granted) sendNotification({ title, body });
  } catch (error) {
    console.warn("Không gửi được thông báo:", error);
  }
}
