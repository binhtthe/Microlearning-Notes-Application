"use client";

import { useState, useEffect } from "react";
import { jwtDecode } from "jwt-decode";
import Link from "next/link";
import { usePathname } from "next/navigation";
import SettingsPopup from "./settings/SettingsPopup";
import { useTranslation } from "../hooks/useTranslation";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { userProfileService } from "@/services/userProfileService";
// Thêm import ở đầu file
import UserDropdownPopup from "./ui/UserDropdownPopup";
import { useUserContext } from "@/contexts/UserContext";
// components/Sidebar.tsx - THÊM vào đầu file
import { useAuthorization } from "@/hooks/useAuthorization";
import { UpgradePopup } from "@/components/notes/UpgradePopup";
import { notificationService } from "@/services/notificationService";
import { Notification } from "@/types/notification";

import {
  Plus,
  Target,
  Home as HomeIcon,
  Network,
  FileText,
  DollarSign,
  ChevronRight,
  ChevronLeft,
  Trash2,
  BookOpen,
  Bell,
} from "lucide-react";

interface JwtPayload {
  email: string;
  firstname?: string;
  lastname?: string;
  sub?: string; // Added for Google sub
  userId?: string; // Added for custom userId
}

interface SidebarProps {
  sidebarCollapsed?: boolean;
  setSidebarCollapsed?: (collapsed: boolean) => void;
}

export default function Sidebar({
  sidebarCollapsed: externalSidebarCollapsed,
  setSidebarCollapsed: externalSetSidebarCollapsed,
}: SidebarProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const pathname = usePathname();
  const [showSettings, setShowSettings] = useState(false);
  const [internalSidebarCollapsed, setInternalSidebarCollapsed] =
    useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const { avatar, setAvatar, userName, setUserName } = useUserContext();
  const { canCreateNote, authState } = useAuthorization();
  const [showUpgradePopupSidebar, setShowUpgradePopupSidebar] = useState(false);

  const handleSidebarNewNoteClick = (e: React.MouseEvent) => {
    e.preventDefault();

    if (!canCreateNote) {
      setShowUpgradePopupSidebar(true);
      return;
    }

    router.push("/notes/create");
  };

  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [userId, setUserId] = useState("");
  const [userEmail, setUserEmail] = useState("");

  // Google Picker constants
  const CLIENT_ID =
    "916500698287-g6987pu1vp5uvi51tklkrukcmn8ets00.apps.googleusercontent.com";
  const SCOPES =
    "openid email profile https://www.googleapis.com/auth/documents.readonly https://www.googleapis.com/auth/drive.readonly";

  // Google Picker types
  type WindowWithGapiGoogle = typeof window & {
    gapi?: unknown;
    google?: unknown;
  };

  type GapiWithAuth2 = {
    auth2: {
      init: (config: { client_id: string; scope: string }) => void;
    };
  };

  // Use external state if provided, otherwise use internal state
  const sidebarCollapsed =
    externalSidebarCollapsed !== undefined
      ? externalSidebarCollapsed
      : internalSidebarCollapsed;
  const setSidebarCollapsed =
    externalSetSidebarCollapsed || setInternalSidebarCollapsed;

  useEffect(() => {
    try {
      const token = localStorage.getItem("token");
      if (token) {
        const decoded = jwtDecode<JwtPayload>(token);
        const email = decoded.email;
        const firstName = decoded.firstname ?? "";
        const lastName = decoded.lastname ?? "";
        const fullName = `${firstName} ${lastName}`.trim();
        setUserEmail(email);
        setUserName(fullName);
        setUserId(decoded.sub || decoded.userId || "");
        // Chỉ fetch avatar từ server nếu UserContext chưa có avatar
        if (!avatar && (decoded.sub || decoded.userId)) {
          userProfileService
            .getUserProfile(String((decoded.sub || decoded.userId) ?? ""))
            .then((res) => {
              if (res.success && res.data && res.data.avatar) {
                setAvatar(res.data.avatar);
              }
            });
        }
      }
    } catch (error) {
      console.error("Failed to decode token:", error);
    }
    setAvatarLoadError(false); // Reset error on mount
  }, [setAvatar, avatar, setUserName]);

  // Fetch notifications and unread count
  useEffect(() => {
    const fetchNotifications = async () => {
      // Skip if notification service is not available
      if (!notificationService) {
        console.warn('Notification service not available');
        return;
      }
      try {
        const response = await notificationService.getNotifications({
          status: ['PENDING', 'SENT'],
          limit: 50
        });



        if (response.success && response.data) {
          // Handle both API response formats: data.notifications or data.items
          const notificationArray = (response.data as { notifications?: unknown[]; items?: unknown[] }).notifications || (response.data as { notifications?: unknown[]; items?: unknown[] }).items || [];

          if (Array.isArray(notificationArray)) {
            const unread = (notificationArray as Notification[]).filter(n => n.status === 'PENDING' || n.status === 'SENT').length;
            setUnreadCount(unread);
          } else {
            console.warn('No notifications array found in response:', response);
            setUnreadCount(0);
          }
        } else {
          // Handle case where no data is returned or data is not in expected format
          console.warn('Unexpected notification response format:', response);
          setUnreadCount(0);
        }
      } catch (error) {
        console.error('Failed to fetch notifications:', error);
        // Set safe defaults on error
        setUnreadCount(0);
      }
    };

    fetchNotifications();

    // Poll for new notifications every 30 seconds
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  // Google login
  useEffect(() => {
    if (typeof window === "undefined") return;
    import("gapi-script").then(({ gapi }) => {
      function start() {
        (gapi as GapiWithAuth2).auth2.init({
          client_id: CLIENT_ID,
          scope: SCOPES,
        });
      }
      const gapiLoad = (
        (window as WindowWithGapiGoogle).gapi as {
          load: (lib: string, cb: () => void) => void;
        }
      ).load;
      gapiLoad("auth2", start);
      (window as WindowWithGapiGoogle).gapi = gapi;
    });
  }, []);

  const getInitials = () => {
    if (userName) {
      return userName
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);
    }
    if (userEmail) {
      return userEmail.slice(0, 2).toUpperCase();
    }
    return "JD";
  };

  const handleAvatarError = () => setAvatarLoadError(true);

  return (
    <>
      <aside
        className={`${
          sidebarCollapsed ? "w-20" : "w-64"
        } bg-[var(--card)] border-r border-[var(--border)] h-screen transition-all duration-300 ease-in-out fixed left-0 top-0 z-30 flex flex-col`}
      >
        {/* User Profile Section at top - Notion-style */}
        <div className="p-3 border-b border-[var(--border)]">
          {sidebarCollapsed ? (
            <div className="flex justify-center">
              {avatar && !avatarLoadError ? (
                <Image
                  src={avatar}
                  alt="Avatar"
                  width={36}
                  height={36}
                  className="rounded-lg object-cover w-9 h-9"
                  onError={handleAvatarError}
                  unoptimized={true}
                />
              ) : (
                <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer">
                  <span className="text-white font-semibold text-sm">
                    {getInitials()}
                  </span>
                </div>
              )}
              {/* Không render UserDropdownPopup khi sidebar bị thu gọn */}
            </div>
          ) : (
            <div className="w-full flex items-center space-x-3 p-2 hover:bg-[var(--accent)] rounded-lg transition-all duration-200 group">
              {avatar && !avatarLoadError ? (
                <Image
                  src={avatar}
                  alt="Avatar"
                  width={36}
                  height={36}
                  className="rounded-lg object-cover w-9 h-9"
                  onError={handleAvatarError}
                  unoptimized={true}
                />
              ) : (
                <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center shadow-md group-hover:shadow-lg transition-shadow">
                  <span className="text-white font-semibold text-sm">
                    {getInitials()}
                  </span>
                </div>
              )}
              <UserDropdownPopup
                userName={userName}
                userEmail={userEmail ? String(userEmail) : ""}
                userId={userId ? String(userId) : ""}
                onSettingsClick={() => setShowSettings(true)}
              />
            </div>
          )}
        </div>

        {/* Toggle Button - positioned on the border */}
        <button
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          className="absolute -right-3 top-6 w-6 h-6 bg-[var(--secondary)] text-white rounded-full flex items-center justify-center hover:bg-[var(--secondary-hover)] transition-colors shadow-md border-2 border-white z-20"
          title={
            sidebarCollapsed ? t("ui.expandSidebar") : t("ui.collapseSidebar")
          }
        >
          {sidebarCollapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <ChevronLeft className="w-4 h-4" />
          )}
        </button>

        {/* New Note Button */}
        <div className="p-4">
          {sidebarCollapsed ? (
            <button
              onClick={handleSidebarNewNoteClick}
              className="w-12 h-12 mx-auto flex items-center justify-center bg-[var(--primary)] text-white rounded-xl hover:bg-[var(--primary-hover)] transition-colors shadow-md"
              title={t("ui.newNote")}
            >
              <Plus className="w-7 h-7" />
            </button>
          ) : (
            <button
              onClick={handleSidebarNewNoteClick}
              className="w-full flex items-center justify-center space-x-2 bg-[var(--primary)] text-white px-4 py-2 rounded-lg hover:bg-[var(--primary-hover)] transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{t("ui.newNote")}</span>
            </button>
          )}
        </div>

        <nav className="px-3 space-y-1 flex-1 flex flex-col">
          <div className="flex-1">
            {!sidebarCollapsed && (
              <div className="mb-3">
                <h3 className="text-xs font-medium text-[var(--muted)] uppercase tracking-wider mb-2 px-2">
                  {t("ui.workspace")}
                </h3>
              </div>
            )}

            {/* Workspace Navigation */}
            <div className="space-y-1">
              <Link
                href="/home"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } ${
                  pathname === "/home"
                    ? "bg-[var(--accent)] text-[var(--primary)]"
                    : "hover:bg-[var(--accent)] transition-all hover:shadow-sm"
                }`}
                title={sidebarCollapsed ? t("nav.home") : ""}
              >
                <HomeIcon
                  className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"}
                />
                {!sidebarCollapsed && (
                  <span className="text-sm">{t("nav.home")}</span>
                )}
              </Link>
              <Link
                href="/payment"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } ${
                  pathname === "/payment"
                    ? "bg-[var(--accent)] text-[var(--primary)]"
                    : "hover:bg-[var(--accent)] transition-all hover:shadow-sm"
                }`}
                title={sidebarCollapsed ? t("nav.pricing") : ""}
              >
                <DollarSign
                  className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"}
                />
                {!sidebarCollapsed && (
                  <span className="text-sm">{t("nav.pricing")}</span>
                )}
              </Link>
              <Link
                href="/notes/by-user"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } ${
                  pathname === "/notes/by-user"
                    ? "bg-[var(--accent)] text-[var(--primary)]"
                    : "hover:bg-[var(--accent)] transition-all hover:shadow-sm"
                }`}
                title={sidebarCollapsed ? t("nav.allNotes") : ""}
              >
                <FileText
                  className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"}
                />
                {!sidebarCollapsed && (
                  <span className="text-sm">{t("nav.allNotes")}</span>
                )}
              </Link>
              <Link
                href="/atoms/all"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } ${
                  pathname === "/atoms/all"
                    ? "bg-[var(--accent)] text-[var(--primary)]"
                    : "hover:bg-[var(--accent)] transition-all hover:shadow-sm"
                }`}
                title={sidebarCollapsed ? t("nav.allAtoms") : ""}
              >
                <BookOpen
                  className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"}
                />
                {!sidebarCollapsed && (
                  <span className="text-sm">{t("nav.allAtoms")}</span>
                )}
              </Link>

              {/* Notifications Link */}
              <Link
                href="/notifications"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } ${pathname === "/notifications" ? "bg-[var(--accent)] text-[var(--primary)]" : "hover:bg-[var(--accent)] transition-all hover:shadow-sm"}`}
                title={sidebarCollapsed ? t('nav.notifications') : ""}
              >
                <div className="relative">
                  <Bell className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"} />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-4 w-4 flex items-center justify-center min-w-[16px] text-[10px] font-medium">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </div>
                {!sidebarCollapsed && (
                  <span className="text-sm">{t("nav.notifications")}</span>
                )}
              </Link>

              {/* Archive Page Link
              <Link
                href="/archive"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } ${pathname === "/archive" ? "bg-[var(--accent)] text-[var(--primary)]" : "hover:bg-[var(--accent)] transition-all hover:shadow-sm"}`}
                title={sidebarCollapsed ? t('nav.archive') : ""}
              >
                <ArchiveIcon className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"} />
                {!sidebarCollapsed && (
                  <span className="text-sm">{t("nav.archive")}</span>
                )}
              </Link> */}
              <Link
                href="/mindmaps"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } ${
                  pathname === "/mindmaps"
                    ? "bg-[var(--accent)] text-[var(--primary)]"
                    : "hover:bg-[var(--accent)] transition-all hover:shadow-sm"
                }`}
                title={sidebarCollapsed ? t("nav.mindmaps") : ""}
              >
                <Network className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"} />
                {!sidebarCollapsed && (
                  <span className="text-sm">{t("nav.mindmaps")}</span>
                )}
              </Link>
              <Link
                href="/reviews/unified/atomDueReview"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } ${
                  pathname === "/reviews/unified/atomDueReview"
                    ? "bg-[var(--accent)] text-[var(--primary)]"
                    : "hover:bg-[var(--accent)] transition-all hover:shadow-sm"
                }`}
                title={sidebarCollapsed ? t("nav.recallStudio") : ""}
              >
                <Target className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"} />
                {!sidebarCollapsed && (
                  <span className="text-sm">{t("nav.recallStudio")}</span>
                )}
              </Link>

              <Link
                href="/notes/recyclebin"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } ${
                  pathname === "/notes/recyclebin"
                    ? "bg-[var(--accent)] text-[var(--primary)]"
                    : "hover:bg-[var(--accent)] transition-all hover:shadow-sm"
                }`}
                title={sidebarCollapsed ? t("nav.recycleBin") : ""}
              >
                <Trash2 className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"} />
                {!sidebarCollapsed && (
                  <span className="text-sm">{t("nav.recycleBin")}</span>
                )}
              </Link>
            </div>
          </div>

          {/* Bottom section - Settings and other options */}
        </nav>
        {/* End of sidebar content */}
      </aside>
      <SettingsPopup
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
      />

      <UpgradePopup
        isOpen={showUpgradePopupSidebar}
        onClose={() => setShowUpgradePopupSidebar(false)}
        limits={authState?.limits}
      />
    </>
  );
}
