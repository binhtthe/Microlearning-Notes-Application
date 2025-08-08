// components/home/QuickActionsSection.tsx
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Network, Target, BarChart3 } from "lucide-react";
import { useAuthorization } from "@/hooks/useAuthorization";
import { UpgradePopup } from "@/components/notes/UpgradePopup";

export default function QuickActionsSection() {
  const router = useRouter();
  const { canCreateNote, authState } = useAuthorization();
  const [showUpgradePopup, setShowUpgradePopup] = useState(false);

  const handleNewNoteClick = (e: React.MouseEvent) => {
    e.preventDefault();

    if (!canCreateNote) {
      // Block và show popup ngay tại home
      setShowUpgradePopup(true);
      return;
    }

    // Chỉ redirect khi có quyền
    router.push("/notes/create");
  };

  return (
    <>
      <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] overflow-hidden">
        <div className="p-4 border-b border-[var(--border)]">
          <h3 className="font-semibold">Quick Actions</h3>
        </div>
        <div className="p-4 space-y-2">
          {/* ✅ THAY ĐỔI: Link thành button */}
          <button
            onClick={handleNewNoteClick}
            className="w-full flex items-center space-x-3 p-3 hover:bg-[var(--accent)] rounded-lg transition-colors text-left"
          >
            <Plus className="w-4 h-4 text-[var(--primary)]" />
            <span className="text-sm">Create New Note</span>
          </button>

          {/* Các button khác giữ nguyên */}
          <button className="w-full flex items-center space-x-3 p-3 hover:bg-[var(--accent)] rounded-lg transition-colors text-left">
            <Network className="w-4 h-4 text-[var(--primary)]" />
            <span className="text-sm">Explore Knowledge Graph</span>
          </button>
          <button className="w-full flex items-center space-x-3 p-3 hover:bg-[var(--accent)] rounded-lg transition-colors text-left">
            <Target className="w-4 h-4 text-[var(--primary)]" />
            <span className="text-sm">Practice Recall</span>
          </button>
          <button className="w-full flex items-center space-x-3 p-3 hover:bg-[var(--accent)] rounded-lg transition-colors text-left">
            <BarChart3 className="w-4 h-4 text-[var(--primary)]" />
            <span className="text-sm">View Analytics</span>
          </button>
        </div>
      </div>

      {/* ✅ THÊM: Popup overlay */}
      <UpgradePopup
        isOpen={showUpgradePopup}
        onClose={() => setShowUpgradePopup(false)}
        limits={authState?.limits}
      />
    </>
  );
}
