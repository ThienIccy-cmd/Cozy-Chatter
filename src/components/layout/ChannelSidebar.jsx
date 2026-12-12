import { ChevronDown, Hash } from "lucide-react";
import { currentChannel, servers } from "../../data/mock";
import "./ChannelSidebar.css";

export default function ChannelSidebar() {
  const server = servers[0];

  return (
    <aside className="channel-sidebar" aria-label="Kênh">
      <button className="channel-sidebar__server" type="button">
        <span>{server.name}</span>
        <ChevronDown size={16} strokeWidth={1.8} aria-hidden="true" />
      </button>

      <nav className="channel-sidebar__channels" aria-label="Kênh văn bản">
        <h2 className="channel-sidebar__heading">Kênh văn bản</h2>
        <button
          className="channel-sidebar__channel"
          type="button"
          aria-current="page"
        >
          <Hash size={18} strokeWidth={1.7} aria-hidden="true" />
          <span>{currentChannel.name}</span>
        </button>
      </nav>
    </aside>
  );
}
