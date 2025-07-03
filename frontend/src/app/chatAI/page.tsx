// page.tsx (Refactored)
// Thay thế toàn bộ nội dung file page.tsx bằng nội dung này

"use client";

import React from "react";
import Sidebar from "@/components/Sidebar";
import { ChatContainer } from "./components/chat/ChatContainer";

export default function ChatAIPage() {
  return (
    <div className="flex h-screen bg-gray-50 text-gray-900">
      {/* Main Sidebar */}
      <div className="w-64 flex-shrink-0">
        <Sidebar todayReviewCount={3} />
      </div>

      {/* Chat Container */}
      <div className="flex-1">
        <ChatContainer />
      </div>
    </div>
  );
}