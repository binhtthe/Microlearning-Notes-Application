import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { ChevronDown, Settings, LogOut } from "lucide-react";
import { useTranslation } from "../../hooks/useTranslation";

interface UserDropdownPopupProps {
  userName: string;
  userEmail: string;
  userId: string;
  onSettingsClick: () => void; // Callback để mở settings popup
}

const UserDropdownPopup = ({
  userName,
  onSettingsClick,
}: UserDropdownPopupProps) => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleDropdown = () => {
    setIsOpen(!isOpen);
  };

  const handleSettingsClick = () => {
    setIsOpen(false); // Đóng dropdown
    onSettingsClick(); // Gọi callback để mở settings popup
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleDropdown();
    }
  };

  return (
    <div className="relative flex-1" ref={dropdownRef}>
      {/* Trigger Button */}
      <div
        role="button"
        tabIndex={0}
        onClick={toggleDropdown}
        onKeyDown={handleKeyDown}
        className="w-full text-left min-w-0 cursor-pointer flex items-center justify-between"
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <p className="text-sm font-medium text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors leading-tight truncate">
          {userName || "John Doe"}
        </p>
        <ChevronDown
          className={`w-4 h-4 text-[var(--muted)] transition-transform ml-2 ${
            isOpen ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </div>

      {/* Dropdown Menu */}
      {isOpen && (
        <div 
          className="absolute top-full left-2/3 transform -translate-x-1/2 mt-2 w-80 bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-lg z-50"
          role="menu"
        >
          {/* User Info Header */}
          <div className="p-4 border-b border-[var(--border)]"></div>

          {/* Menu Items */}
          <div className="p-1">
            <button
              onClick={handleSettingsClick}
              className="w-full flex items-center space-x-3 px-3 py-2 text-sm text-[var(--foreground)] hover:bg-[var(--accent)] rounded transition-colors"
              role="menuitem"
            >
              <Settings className="w-4 h-4" aria-hidden="true" />
              <span>{t("nav.settings")}</span>
            </button>
          </div>

          <div className="p-1">
            <Link
              href="/logout"
              onClick={() => setIsOpen(false)}
              className="w-full flex items-center space-x-3 px-3 py-2 text-sm text-[var(--foreground)] hover:bg-[var(--accent)] rounded transition-colors"
              role="menuitem"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>{t("nav.logout")}</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserDropdownPopup;
