// components/chat/ModeSelector.tsx - HORIZONTAL TABS STYLE

import React from "react";
import { Search, Globe, ChevronDown } from "lucide-react";

export type ChatMode = "ask" | "research";

interface ModeSelectorProps {
  selectedMode: ChatMode;
  onModeChange: (mode: ChatMode) => void;
  className?: string;
}

export const ModeSelector: React.FC<ModeSelectorProps> = ({
  selectedMode,
  onModeChange,
  className = "",
}) => {
  const modes = [
    {
      id: "ask" as ChatMode,
      title: "Ask",
      icon: Search,
      activeColor: "text-blue-700 bg-blue-50 border-blue-200",
      inactiveColor: "text-gray-500 hover:text-blue-700 hover:bg-blue-50",
    },
    {
      id: "research" as ChatMode,
      title: "Research",
      icon: Globe,
      activeColor: "text-blue-700 bg-blue-50 border-blue-200",
      inactiveColor: "text-gray-500 hover:text-blue-700 hover:bg-blue-50",
    },
  ];

  return (
    <div className={`flex items-center gap-1 ${className}`}>
      {modes.map((mode) => {
        const Icon = mode.icon;
        const isSelected = selectedMode === mode.id;

        return (
          <button
            key={mode.id}
            onClick={() => onModeChange(mode.id)}
            className={`
        flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium
        transition-all duration-200 border
        ${
          isSelected
            ? mode.activeColor + " border-current"
            : mode.inactiveColor + " border-transparent"
        }
      `}
          >
            <Icon size={16} />
            <span>{mode.title}</span>
            {isSelected && <ChevronDown size={14} />}
          </button>
        );
      })}
    </div>
  );
};

export default ModeSelector;
