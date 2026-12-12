import { useState } from "react";
import TitleBar from "./components/layout/TitleBar";
import ServerRail from "./components/layout/ServerRail";
import ChannelSidebar from "./components/layout/ChannelSidebar";
import ChatArea from "./components/chat/ChatArea";
import MemberList from "./components/members/MemberList";

export default function App() {
  const [membersOpen, setMembersOpen] = useState(true);

  return (
    <div className="app">
      <TitleBar />
      <div className="window">
        <div className="sidebar-dock">
          <ServerRail />
          <ChannelSidebar />
        </div>
        <ChatArea
          membersOpen={membersOpen}
          onToggleMembers={() => setMembersOpen((open) => !open)}
        />
        {membersOpen && <MemberList />}
      </div>
    </div>
  );
}