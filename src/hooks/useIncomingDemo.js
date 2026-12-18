import { useEffect, useRef } from "react";
import { currentUser } from "../data/mock";

// There is no backend, so nothing ever arrives on its own. These two scripted
// messages make unread badges, mentions and the notification card visible.
// Set to false to switch the demo off.
const ENABLED = true;

const SCRIPT = [
  {
    delay: 9000,
    serverId: "mono",
    channelId: "announcements",
    authorId: "minh",
    text: () => "Cậu xem qua bản thiết kế Figma mới chưa?",
  },
  {
    delay: 22000,
    serverId: "mono",
    channelId: "ideas",
    authorId: "linh",
    text: () => `@${currentUser.name} mình có ý tưởng cho phần trạng thái tải, cậu xem giúp nhé!`,
  },
];

export function useIncomingDemo(onMessage) {
  const handler = useRef(onMessage);
  handler.current = onMessage; // always call the latest closure without restarting the timers

  useEffect(() => {
    if (!ENABLED) return undefined;
    const timers = SCRIPT.map((item) =>
      setTimeout(() => handler.current({ ...item, text: item.text() }), item.delay),
    );
    return () => timers.forEach(clearTimeout);
  }, []);
}
