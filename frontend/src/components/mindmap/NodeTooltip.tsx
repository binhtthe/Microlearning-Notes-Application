"use client";

import { useMindmapStore } from "@/hooks/useMindmapStore";

export default function NodeTooltip() {
  const tooltipContent = useMindmapStore((state) => state.tooltipContent);
  const tooltipPosition = useMindmapStore((state) => state.tooltipPosition);
  const theme = useMindmapStore((state) => state.theme);

  if (!tooltipContent || !tooltipPosition) return null;

  const style: React.CSSProperties = {
    position: "fixed",
    left: tooltipPosition.x + 10,
    top: tooltipPosition.y + 10,
    backgroundColor: theme === "dark" ? "#333" : "#f9f9f9",
    color: theme === "dark" ? "#fff" : "#000",
    padding: "6px 10px",
    borderRadius: "6px",
    boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
    fontSize: "0.85rem",
    pointerEvents: "none",
    zIndex: 100,
  };

  return (
  <div style={style}>
    {tooltipContent.split("\n").map((line, idx) => (
      <div key={idx}>{line}</div>
    ))}
  </div>
);
}
