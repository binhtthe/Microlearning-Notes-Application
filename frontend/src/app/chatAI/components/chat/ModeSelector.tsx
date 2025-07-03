// components/chat/ModeSelector.tsx - FIXED: Removed unused imports

import React from 'react';
import { Search, Globe } from 'lucide-react'; // ✅ REMOVED: Unused imports MessageCircle, BookOpen, Brain

export type ChatMode = 'ask' | 'research';

interface ModeSelectorProps {
  selectedMode: ChatMode;
  onModeChange: (mode: ChatMode) => void;
  className?: string;
}

export const ModeSelector: React.FC<ModeSelectorProps> = ({
  selectedMode,
  onModeChange,
  className = ""
}) => {
  const modes = [
    {
      id: 'ask' as ChatMode,
      title: 'Ask',
      description: 'Search your notes, atoms & knowledge base',
      icon: Search,
      color: 'blue',
      bgColor: 'bg-blue-50',
      borderColor: 'border-blue-200',
      textColor: 'text-blue-700',
      activeColor: 'bg-blue-100 border-blue-400 text-blue-800'
    },
    {
      id: 'research' as ChatMode,
      title: 'Research',
      description: 'Explore new topics & external knowledge',
      icon: Globe,
      color: 'green',
      bgColor: 'bg-green-50',
      borderColor: 'border-green-200',
      textColor: 'text-green-700',
      activeColor: 'bg-green-100 border-green-400 text-green-800'
    }
  ];

  return (
    <div className={`flex gap-3 ${className}`}>
      {modes.map((mode) => {
        const Icon = mode.icon;
        const isSelected = selectedMode === mode.id;
        
        return (
          <button
            key={mode.id}
            onClick={() => onModeChange(mode.id)}
            className={`
              flex-1 p-4 rounded-lg border-2 transition-all duration-200 text-left
              ${isSelected 
                ? mode.activeColor + ' shadow-md transform scale-105' 
                : mode.bgColor + ' ' + mode.borderColor + ' hover:' + mode.activeColor
              }
            `}
          >
            <div className="flex items-start gap-3">
              <div className={`
                p-2 rounded-lg flex-shrink-0
                ${isSelected ? 'bg-white shadow-sm' : 'bg-white/70'}
              `}>
                <Icon size={20} className={mode.textColor} />
              </div>
              
              <div className="min-w-0 flex-1">
                <h3 className={`
                  font-semibold text-sm mb-1
                  ${isSelected ? mode.textColor : 'text-gray-700'}
                `}>
                  {mode.title}
                </h3>
                <p className={`
                  text-xs leading-relaxed
                  ${isSelected ? mode.textColor + '/80' : 'text-gray-500'}
                `}>
                  {mode.description}
                </p>
              </div>
            </div>
            
            {/* Active indicator */}
            {isSelected && (
              <div className="mt-2 flex items-center gap-1 text-xs font-medium">
                <div className={`w-2 h-2 rounded-full ${mode.textColor.replace('text-', 'bg-')}`}></div>
                <span className={mode.textColor}>Active Mode</span>
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default ModeSelector;