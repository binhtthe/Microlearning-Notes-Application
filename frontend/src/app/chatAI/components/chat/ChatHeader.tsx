// components/chat/ChatHeader.tsx
// Tạo file components/chat/ChatHeader.tsx và copy toàn bộ nội dung này vào

import React from "react";
import { Bot, Brain, Search, BookOpen, Lightbulb, FileText, MessageCircle } from "lucide-react";
import { MemoryContext } from "../../types/chat.types";

interface ChatHeaderProps {
  waitingForApproval: boolean;
  memoryContext: MemoryContext | null;
}

export const ChatHeader: React.FC<ChatHeaderProps> = ({
  waitingForApproval,
  memoryContext
}) => {
  const features = [
    {
      icon: Search,
      title: "Smart Search",
      desc: "Context-aware search",
      color: "bg-blue-100 text-blue-600",
    },
    {
      icon: BookOpen,
      title: "Research",
      desc: "Deep knowledge exploration",
      color: "bg-green-100 text-green-600",
    },
    {
      icon: Lightbulb,
      title: "Examples",
      desc: "Concrete illustrations",
      color: "bg-yellow-100 text-yellow-600",
    },
    {
      icon: FileText,
      title: "Summarize",
      desc: "Content summaries",
      color: "bg-purple-100 text-purple-600",
    },
    {
      icon: Brain,
      title: "Memory",
      desc: "Personalized learning",
      color: "bg-pink-100 text-pink-600",
    },
    {
      icon: MessageCircle,
      title: "Chat",
      desc: "Natural conversation",
      color: "bg-indigo-100 text-indigo-600",
    },
  ];

  return (
    <div className="border-b border-gray-200 bg-white px-8 py-6">
      <div className="text-center max-w-4xl mx-auto">
        <div className="flex items-center justify-center gap-3 mb-4">
          <div className="relative">
            <div className="p-3 bg-blue-600 rounded-lg">
              <Bot size={24} className="text-white" />
            </div>
            {memoryContext &&
              (memoryContext.personalized_suggestions.length > 0 ||
                memoryContext.user_insights.length > 0) && (
                <div className="absolute -top-1 -right-1 w-3 h-3 bg-purple-500 rounded-full animate-pulse"></div>
              )}
          </div>
          <h1 className="text-3xl font-bold text-gray-900">MicroNote AI</h1>
          <div className="flex items-center gap-2">
            {waitingForApproval && (
              <div className="px-3 py-1 bg-amber-100 text-amber-700 rounded-full text-sm font-medium animate-pulse">
                Waiting for approval
              </div>
            )}
            {memoryContext && memoryContext.context_notes_count > 0 && (
              <div className="px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-sm font-medium flex items-center gap-1">
                <Brain size={12} />
                {memoryContext.context_notes_count} notes loaded
              </div>
            )}
          </div>
        </div>

        <p className="text-lg text-gray-600 mb-6">
          Powered by LangGraph Intelligence with Cross-Session Memory
        </p>

        {/* Features Grid */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4 max-w-5xl mx-auto">
          {features.map((feature, idx) => (
            <div key={idx} className="text-center p-3">
              <div className={`inline-flex p-3 rounded-lg mb-2 ${feature.color}`}>
                <feature.icon size={18} />
              </div>
              <div className="font-medium text-sm mb-1 text-gray-900">
                {feature.title}
              </div>
              <div className="text-xs text-gray-500">{feature.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};