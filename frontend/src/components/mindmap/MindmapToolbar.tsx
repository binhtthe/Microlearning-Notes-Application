// MindmapToolbar.tsx
"use client";

import { useMindmapStore } from "@/hooks/useMindmapStore";
import React from "react";

export default function MindmapToolbar({ className = "" }: { className?: string }) {
  const orientation = useMindmapStore((state) => state.orientation);
  const setOrientation = useMindmapStore((state) => state.setOrientation);

  const theme = useMindmapStore((state) => state.theme);
  const setTheme = useMindmapStore((state) => state.setTheme);

  const setTriggerZoomToFit = useMindmapStore((state) => state.setTriggerZoomToFit);

  const handleToggleOrientation = () => {
    if (orientation === "vertical") setOrientation("horizontal");
    else if (orientation === "horizontal") setOrientation("radial");
    else setOrientation("vertical");
  };

  const handleToggleTheme = () => {
    if (theme === "light") setTheme("dark");
    else setTheme("light");
  };

  const ToolbarButton = ({
    icon,
    label,
    onClick,
    bgColor = "bg-blue-500",
  }: {
    icon: string;
    label: string;
    onClick: () => void;
    bgColor?: string;
  }) => (
    <div className="relative group">
      <button
        onClick={onClick}
        className={`w-10 h-10 flex items-center justify-center ${bgColor} text-white rounded-full hover:scale-105 transition-transform`}
      >
        <span className="text-lg">{icon}</span>
      </button>
      <div className="absolute left-12 top-1/2 -translate-y-1/2 bg-black text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition whitespace-nowrap z-50">
        {label}
      </div>
    </div>
  );

  return (
    <div className={`z-50 flex flex-row gap-3 p-3 bg-white/90 dark:bg-[#1f2937]/90 rounded-xl shadow-lg border border-gray-200 dark:border-gray-600 ${className}`}>
      <ToolbarButton
        icon={orientation === "vertical" ? "↕" : orientation === "horizontal" ? "↔" : "🔄"}
        label={`Layout: ${orientation}`}
        onClick={handleToggleOrientation}
        bgColor="bg-blue-500"
      />
      <ToolbarButton
        icon={theme === "dark" ? "☀️" : "🌙"}
        label={`Giao diện: ${theme}`}
        onClick={handleToggleTheme}
        bgColor={theme === "dark" ? "bg-yellow-500" : "bg-gray-700"}
      />
      <ToolbarButton
        icon="🔍"
        label="Zoom to Fit"
        onClick={setTriggerZoomToFit}
        bgColor="bg-purple-500"
      />
    </div>
  );
}
