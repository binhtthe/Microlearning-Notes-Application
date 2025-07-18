// page.tsx - REDESIGNED VERSION
"use client";

import React from "react";
import Sidebar from "@/components/Sidebar";
import { ChatContainer } from "./components/chat/ChatContainer";

export default function ChatAIPage() {
  return (
    <div className="flex h-screen bg-gradient-to-br from-slate-50 to-blue-50/30">
      {/* Left Sidebar - Navigation */}
      <div className="w-64 flex-shrink-0 bg-white border-r border-slate-200/60 shadow-sm">
        <Sidebar todayReviewCount={3} />
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <ChatContainer />
      </div>
    </div>
  );
}