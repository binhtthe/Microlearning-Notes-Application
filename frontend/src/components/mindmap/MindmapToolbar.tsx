"use client";

import { useMindmapStore } from "@/hooks/useMindmapStore";

export default function MindmapToolbar() {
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
    // else if (theme === "dark") setTheme("biology");
    // else if (theme === "biology") setTheme("history");
    else setTheme("light");
  };

  return (
    <div className="absolute top-4 left-4 z-50 flex gap-2">
      <button
        onClick={handleToggleOrientation}
        className="bg-blue-500 text-white px-3 py-1 rounded hover:brightness-110"
      >
        🔄 Layout: {orientation}
      </button>

      <button
        onClick={handleToggleTheme}
        className="bg-green-500 text-white px-3 py-1 rounded hover:brightness-110"
      >
        🎨 Theme: {theme}
      </button>

      <button
        onClick={setTriggerZoomToFit}
        className="bg-purple-500 text-white px-3 py-1 rounded hover:brightness-110"
      >
        🔍 Auto-Fit
      </button>
    </div>
  );
}
