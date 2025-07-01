"use client";

import { useMindmapStore } from "@/hooks/useMindmapStore";

interface AtomListSidebarProps {
  nodeName: string;
  atomIds: string[];
  onClose: () => void;
}

export default function AtomListSidebar({ nodeName, atomIds, onClose }: AtomListSidebarProps) {
  const theme = useMindmapStore((state) => state.theme);

  return (
    <div
      className={`fixed top-0 right-0 h-full w-80 shadow-lg z-50 transform transition-transform duration-300
        ${theme === "dark" ? "bg-gray-900 text-white" : "bg-white text-black"}`}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b">
        <h3 className="font-semibold text-lg">Atoms in: {nodeName}</h3>
        <button onClick={onClose} className="text-red-500 hover:underline">Close</button>
      </div>
      <div className="p-4 space-y-2 overflow-y-auto">
        {atomIds.length > 0 ? (
          atomIds.map((id, index) => (
            <div key={index} className="p-2 bg-gray-100 rounded text-sm text-gray-800">
              🧬 Atom ID: {id}
            </div>
          ))
        ) : (
          <div className="text-sm text-gray-500">No atoms linked to this node.</div>
        )}
      </div>
    </div>
  );
}
