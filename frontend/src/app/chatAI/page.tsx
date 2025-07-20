// page.tsx - REDESIGNED VERSION
"use client";

import React from "react";
import Sidebar from "@/components/Sidebar";
import { ChatContainer } from "./components/chat/ChatContainer";

export default function ChatAIPage() {
  return (
    <div className="flex h-screen bg-gray-50 text-gray-900">
      {/* Main Sidebar */}
      <div className="w-64 flex-shrink-0">
        <Sidebar />
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <ChatContainer />
      </div>
    </div>
  );
}