"use client";

import { useState, useEffect } from "react";
import { jwtDecode } from "jwt-decode";
import Link from "next/link";
import { usePathname } from "next/navigation";
import SettingsPopup from "./settings/SettingsPopup";
import { useTranslation } from "../hooks/useTranslation";
import Image from "next/image";
import { userProfileService } from "@/services/userProfileService";
// Thêm import ở đầu file
import UserDropdownPopup from "./ui/UserDropdownPopup";

import {
  Plus,
  Target,
  Home as HomeIcon,
  Network,
  FileText,
  DollarSign,
  ChevronRight,
  ChevronLeft,
  Settings,
  Clock,
  MessageCircle,
  Trash2,
  BookOpen,
  TrendingUp,
  Star,
  LogOut,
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
  const { t } = useTranslation();
  const pathname = usePathname();
  const [userName, setUserName] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [internalSidebarCollapsed, setInternalSidebarCollapsed] = useState(false);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [todayReviewCount, setTodayReviewCount] = useState(0);
  const [userId, setUserId] = useState("");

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
      init: (options: { client_id: string; scope: string }) => void;
      getAuthInstance: () => {
        signIn: () => Promise<{
          getAuthResponse: () => { access_token: string };
        }>;
      };
    };
    load: (lib: string, callback: () => void) => void;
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
        // Lấy avatar nếu có userId
        const uid = decoded.sub || decoded.userId || "";
        if (uid) {
          userProfileService.getUserProfile(uid).then((res) => {
            if (res.success && res.data && res.data.avatar) {
              setAvatar(res.data.avatar);
            }
          });
        }
        // Set userId for UserDropdownPopup
        setUserId(decoded.sub || decoded.userId || "");
      }
    } catch (error) {
      console.error("Failed to decode token:", error);
    }
    setAvatarLoadError(false); // Reset error on mount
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
                <Image src={avatar} alt="Avatar" width={36} height={36} className="rounded-lg object-cover w-9 h-9" onError={handleAvatarError} unoptimized={true} />
              ) : (
                <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer">
                  <span className="text-white font-semibold text-sm">
                    {getInitials()}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <button className="w-full flex items-center space-x-3 p-2 hover:bg-[var(--accent)] rounded-lg transition-all duration-200 group">
              {avatar && !avatarLoadError ? (
                <Image src={avatar} alt="Avatar" width={36} height={36} className="rounded-lg object-cover w-9 h-9" onError={handleAvatarError} unoptimized={true} />
              ) : (
                <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center shadow-md group-hover:shadow-lg transition-shadow">
                  <span className="text-white font-semibold text-sm">
                    {getInitials()}
                  </span>
                </div>
              )}

              <UserDropdownPopup
                userName={userName || "John Doe"}
                userEmail={userEmail}
                userId={userId}
                onSettingsClick={() => setShowSettings(true)}
              />
            </button>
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
            <Link href="/notes/create">
              <button
                className="w-12 h-12 mx-auto flex items-center justify-center bg-[var(--primary)] text-white rounded-xl hover:bg-[var(--primary-hover)] transition-colors shadow-md"
                title={t("ui.newNote")}
              >
                <Plus className="w-7 h-7" />
              </button>
            </Link>
          ) : (
            <Link href="/notes/create">
              <button className="w-full flex items-center justify-center space-x-2 bg-[var(--primary)] text-white px-4 py-2 rounded-lg hover:bg-[var(--primary-hover)] transition-colors">
                <Plus className="w-4 h-4" />
                <span>{t("ui.newNote")}</span>
              </button>
            </Link>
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
                } ${pathname === "/home" ? "bg-[var(--accent)] text-[var(--primary)]" : "hover:bg-[var(--accent)] transition-all hover:shadow-sm"}`}
                title={sidebarCollapsed ? t('nav.home') : ""}
              >
                <HomeIcon
                  className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"}
                />
                {!sidebarCollapsed && (
                  <span className="text-sm">{t('nav.home')}</span>
                )}
              </Link>
              <Link
                href="/payment"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } ${pathname === "/payment" ? "bg-[var(--accent)] text-[var(--primary)]" : "hover:bg-[var(--accent)] transition-all hover:shadow-sm"}`}
                title={sidebarCollapsed ? t('nav.pricing') : ""}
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
                } ${pathname === "/notes/by-user" ? "bg-[var(--accent)] text-[var(--primary)]" : "hover:bg-[var(--accent)] transition-all hover:shadow-sm"}`}
                title={sidebarCollapsed ? t('nav.allNotes') : ""}
              >
                <FileText
                  className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"}
                />
                {!sidebarCollapsed && (
                  <span className="text-sm">{t("nav.allNotes")}</span>
                )}
              </Link>
              <Link
                href="/notes/recyclebin"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } hover:bg-[var(--accent)] transition-all hover:shadow-sm`}
                title={sidebarCollapsed ? t('nav.recycleBin') : ""}
              >
                <Trash2 className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"} />
                {!sidebarCollapsed && (
                  <span className="text-sm">{t('nav.recycleBin')}</span>
                )}
              </Link>
              <Link
                href="/atoms/all"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } ${pathname === "/atoms/all" ? "bg-[var(--accent)] text-[var(--primary)]" : "hover:bg-[var(--accent)] transition-all hover:shadow-sm"}`}
                title={sidebarCollapsed ? t('nav.allAtoms') : ""}
              >
                <BookOpen
                  className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"}
                />
                {!sidebarCollapsed && (
                  <span className="text-sm">{t("nav.allAtoms")}</span>
                )}
              </Link>
              <Link
                href="#"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } hover:bg-[var(--accent)] transition-all hover:shadow-sm`}
                title={sidebarCollapsed ? t("nav.knowledgeGraph") : ""}
              >
                <Network className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"} />
                {!sidebarCollapsed && (
                  <span className="text-sm">{t("nav.knowledgeGraph")}</span>
                )}
              </Link>
              <Link
                href="/reviews/unified/review-intro"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } ${pathname === "/reviews/unified/review-intro" ? "bg-[var(--accent)] text-[var(--primary)]" : "hover:bg-[var(--accent)] transition-all hover:shadow-sm"}`}
                title={sidebarCollapsed ? t('nav.recallStudio') : ""}
              >
                <Target className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"} />
                {!sidebarCollapsed && (
                  <span className="text-sm">{t("nav.recallStudio")}</span>
                )}
              </Link>
              <Link
                href="/chatAI"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } ${pathname === "/chatAI" ? "bg-[var(--accent)] text-[var(--primary)]" : "hover:bg-[var(--accent)] transition-all hover:shadow-sm"}`}
                title={sidebarCollapsed ? t('nav.chatAI') : ""}
              >
                <MessageCircle
                  className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"}
                />
                {!sidebarCollapsed && (
                  <span className="text-sm">{t("nav.chatAI")}</span>
                )}
              </Link>
            </div>

            {!sidebarCollapsed && (
              <div className="mb-3 mt-6">
                <h3 className="text-xs font-medium text-[var(--muted)] uppercase tracking-wider mb-2 px-2">
                  {t('ui.private')}
                </h3>
              </div>
            )}

            {/* Private Section */}
            <div className="space-y-1 mt-4">
              <Link
                href="/notes/recyclebin"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } hover:bg-[var(--accent)] transition-all relative hover:shadow-sm`}
                title={
                  sidebarCollapsed ? `${t('nav.reviewQueue')} (${todayReviewCount})` : ""
                }
              >
                <Trash2 className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"} />
                {!sidebarCollapsed && (
                  <>
                    <span className="text-sm">{t('nav.reviewQueue')}</span>
                    <span className="ml-auto bg-[var(--primary)] text-white text-xs px-2 py-1 rounded-full min-w-[20px] text-center">
                      {todayReviewCount}
                    </span>
                  </>
                )}
                {sidebarCollapsed && (
                  <span className="absolute -top-1 -right-1 bg-[var(--primary)] text-white text-xs w-5 h-5 rounded-full flex items-center justify-center">
                    {todayReviewCount}
                  </span>
                )}
              </Link>
              <Link
                href="#"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } hover:bg-[var(--accent)] transition-all hover:shadow-sm`}
                title={sidebarCollapsed ? t('nav.progress') : ""}
              >
                <TrendingUp
                  className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"}
                />
                {!sidebarCollapsed && <span className="text-sm">{t('nav.progress')}</span>}
              </Link>
              <Link
                href="#"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } hover:bg-[var(--accent)] transition-all hover:shadow-sm`}
                title={sidebarCollapsed ? t('nav.favorites') : ""}
              >
                <Star className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"} />
                {!sidebarCollapsed && (
                  <span className="text-sm">{t('nav.favorites')}</span>
                )}
              </Link>
              <Link
                href="/logout"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } hover:bg-[var(--accent)] transition-all hover:shadow-sm`}
                title={sidebarCollapsed ? t('nav.logout') : ""}
              >
                <LogOut className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"} />
                {!sidebarCollapsed && <span className="text-sm">{t('nav.logout')}</span>}
              </Link>

              {/* Add new button */}
              {!sidebarCollapsed && (
                <Link
                  href="/notes/create"
                  className="flex items-center space-x-3 px-2 py-2 rounded-lg hover:bg-[var(--accent)] transition-all hover:shadow-sm text-[var(--muted)] hover:text-[var(--foreground)] group"
                >
                  <Plus className="w-4 h-4 group-hover:text-[var(--primary)]" />
                  <span className="text-sm">{t('nav.addNew')}</span>
                </Link>
              )}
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
    </>
  );
}
