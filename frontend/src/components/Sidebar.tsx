"use client";

import { useState, useEffect, useRef } from "react";
import { jwtDecode } from "jwt-decode";
import Link from "next/link";
import { LogOut } from "lucide-react";

import {
  Plus,
  Target,
  TrendingUp,
  BarChart3,
  Network,
  FileText,
  Star,
  ChevronRight,
  ChevronLeft,
  Settings,
  Clock,
  MessageCircle,
  Trash2,
  Database
} from "lucide-react";
import { useRouter } from "next/navigation";
import { API_URL } from "@/API/URIB";

interface JwtPayload {
  email: string;
  firstname?: string;
  lastname?: string;
}

interface SidebarProps {
  todayReviewCount: number;
  sidebarCollapsed?: boolean;
  setSidebarCollapsed?: (collapsed: boolean) => void;
}

export default function Sidebar({
  todayReviewCount,
  sidebarCollapsed: externalSidebarCollapsed,
  setSidebarCollapsed: externalSetSidebarCollapsed,
}: SidebarProps) {
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [internalSidebarCollapsed, setInternalSidebarCollapsed] =
    useState(false);
  const router = useRouter();
  const [showImportModal, setShowImportModal] = useState(false);
  const [importType, setImportType] = useState<"word" | "pdf" | "gdocs" | null>(
    null
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [googleDocsList, setGoogleDocsList] = useState<
    { id: string; name: string }[]
  >([]);
  const [showDocsList, setShowDocsList] = useState(false);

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

  // interface GooglePickerDoc {
  //   id: string;
  // }
  // interface GooglePickerData {
  //   action: string;
  //   docs?: GooglePickerDoc[];
  // }
  // interface GooglePicker {
  //   picker: {
  //     DocsView: new () => {
  //       setIncludeFolders: (b: boolean) => unknown;
  //       setMimeTypes: (s: string) => unknown;
  //       setSelectFolderEnabled: (b: boolean) => unknown;
  //     };
  //     PickerBuilder: new () => {
  //       addView: (v: unknown) => unknown;
  //       setOAuthToken: (t: string) => unknown;
  //       setDeveloperKey: (k: string) => unknown;
  //       setCallback: (cb: (data: GooglePickerData) => void) => unknown;
  //       build: () => { setVisible: (b: boolean) => void };
  //     };
  //   };
  // }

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
      }
    } catch (error) {
      console.error("Failed to decode token:", error);
    }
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

  const handleGoogleLogin = async (): Promise<string | null> => {
    if (typeof window === "undefined" || !(window as WindowWithGapiGoogle).gapi)
      return null;
    const gapi = (window as WindowWithGapiGoogle).gapi as GapiWithAuth2;
    const auth2 = gapi.auth2.getAuthInstance();
    try {
      const user = await auth2.signIn();
      const token = user.getAuthResponse().access_token;
      setGoogleToken(token);
      return token;
    } catch {
      alert("Đăng nhập Google thất bại!");
      return null;
    }
  };

  // Import handlers
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError("");
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch(`${API_URL}/notes/extract-text-from-document`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (data.success) {
        localStorage.setItem("importedNoteContent", data.content);
        localStorage.setItem("importedNoteFormat", data.format || "plain");
        router.push("/notes/create?imported=1");
      } else {
        setError(data.message || "Import failed");
      }
    } catch {
      setError("Import failed");
    }
    setLoading(false);
    setShowImportModal(false);
  };

  const handleImportGoogleDocs = async () => {
    setError("");
    setLoading(true);
    setShowDocsList(false);
    let token = googleToken;
    if (!token) {
      token = await handleGoogleLogin();
      if (!token) {
        setError("Bạn cần đăng nhập Google để sử dụng chức năng này!");
        setLoading(false);
        return;
      }
    }
    // Fetch Google Docs list using Drive API
    try {
      const res = await fetch(
        "https://www.googleapis.com/drive/v3/files?q=mimeType='application/vnd.google-apps.document' and trashed=false&fields=files(id%2Cname)&pageSize=20",
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const data: { files?: { id: string; name: string }[] } = await res.json();
      if (data.files && Array.isArray(data.files)) {
        setGoogleDocsList(data.files);
        setShowDocsList(true);
      } else {
        setError("Không lấy được danh sách Google Docs");
      }
    } catch {
      setError("Không lấy được danh sách Google Docs");
    }
    setLoading(false);
  };

  // Handler to import selected Google Doc
  const handleSelectGoogleDoc = async (fileId: string) => {
    setError("");
    setLoading(true);
    let token = googleToken;
    if (!token) {
      token = await handleGoogleLogin();
      if (!token) {
        setError("Bạn cần đăng nhập Google để sử dụng chức năng này!");
        setLoading(false);
        return;
      }
    }
    try {
      const res = await fetch(`${API_URL}/notes/import-from-google-docs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: fileId, accessToken: token }),
      });
      const result = await res.json();
      if (result.success) {
        const content = String(result.content ?? "");
        router.push(`/notes/create?content=${encodeURIComponent(content)}`);
      } else {
        setError(result.message || "Import failed");
      }
    } catch {
      setError("Import failed");
    }
    setLoading(false);
    setShowImportModal(false);
    setShowDocsList(false);
  };

  // Modal UI
  const renderImportModal = () => (
    <div className="fixed inset-0 bg-white/30 backdrop-blur-[4px] flex items-center justify-center z-50 animate-fadeInOverlay">
      <div className="bg-white rounded-2xl shadow-2xl p-8 min-w-[340px] max-w-[90vw] flex flex-col items-center relative animate-fadeIn">
        <h2 className="text-xl font-bold mb-6 text-center flex items-center gap-2">
          <Plus className="w-6 h-6 text-[var(--primary)]" />
          Import Document
        </h2>
        {!showDocsList ? (
          <div className="flex flex-col gap-4 w-full">
            <button
              className="flex items-center gap-3 px-5 py-3 rounded-lg border border-blue-500 text-blue-700 font-medium bg-blue-50 hover:bg-blue-100 transition-colors group"
              onClick={() => {
                setImportType("word");
                setTimeout(() => fileInputRef.current?.click(), 100);
              }}
            >
              <FileText className="w-5 h-5 text-blue-500 group-hover:scale-110 transition-transform" />
              Import Word
            </button>
            <button
              className="flex items-center gap-3 px-5 py-3 rounded-lg border border-green-500 text-green-700 font-medium bg-green-50 hover:bg-green-100 transition-colors group"
              onClick={() => {
                setImportType("pdf");
                setTimeout(() => fileInputRef.current?.click(), 100);
              }}
            >
              <FileText className="w-5 h-5 text-green-500 group-hover:scale-110 transition-transform" />
              Import PDF
            </button>
            <button
              className="flex items-center gap-3 px-5 py-3 rounded-lg border border-yellow-500 text-yellow-700 font-medium bg-yellow-50 hover:bg-yellow-100 transition-colors group"
              onClick={handleImportGoogleDocs}
            >
              <FileText className="w-5 h-5 text-yellow-500 group-hover:scale-110 transition-transform" />
              Import Google Docs
            </button>
          </div>
        ) : (
          <div className="w-full">
            <h3 className="text-base font-semibold mb-3 text-gray-700">
              Select a Google Doc to import:
            </h3>
            <ul className="max-h-60 overflow-y-auto divide-y divide-gray-100 rounded border border-gray-200 bg-gray-50">
              {googleDocsList.length === 0 && (
                <li className="p-4 text-gray-500 text-center">
                  No documents found
                </li>
              )}
              {googleDocsList.map((doc) => (
                <li
                  key={doc.id}
                  className="flex items-center justify-between px-4 py-2 hover:bg-yellow-100 transition-colors cursor-pointer"
                  onClick={() => handleSelectGoogleDoc(doc.id)}
                >
                  <span className="truncate max-w-[200px]">{doc.name}</span>
                  <button className="ml-2 px-3 py-1 rounded bg-yellow-400 text-white text-xs font-semibold hover:bg-yellow-500">
                    Import
                  </button>
                </li>
              ))}
            </ul>
            <button
              className="mt-4 text-sm text-blue-600 hover:underline"
              onClick={() => setShowDocsList(false)}
            >
              ← Back
            </button>
          </div>
        )}
        <button
          className="mt-8 px-5 py-2 rounded-lg bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold w-full transition-colors"
          onClick={() => {
            setShowImportModal(false);
            setShowDocsList(false);
          }}
        >
          Close
        </button>
        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept={
            importType === "word"
              ? ".doc,.docx"
              : importType === "pdf"
              ? ".pdf"
              : undefined
          }
          style={{ display: "none" }}
          onChange={handleFileChange}
        />
        {loading && <div className="mt-4 text-blue-600">Importing...</div>}
        {error && <div className="mt-4 text-red-600">{error}</div>}
      </div>
      <style jsx global>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: none;
          }
        }
        .animate-fadeIn {
          animation: fadeIn 0.25s ease;
        }
        @keyframes fadeInOverlay {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }
        .animate-fadeInOverlay {
          animation: fadeInOverlay 0.25s ease;
        }
      `}</style>
    </div>
  );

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
              <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer">
                <span className="text-white font-semibold text-sm">
                  {getInitials()}
                </span>
              </div>
            </div>
          ) : (
            <button className="w-full flex items-center space-x-3 p-2 hover:bg-[var(--accent)] rounded-lg transition-all duration-200 group">
              <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center shadow-md group-hover:shadow-lg transition-shadow">
                <span className="text-white font-semibold text-sm">
                  {getInitials()}
                </span>
              </div>
              <div className="flex-1 text-left min-w-0">
                <p className="text-sm font-medium text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors leading-tight truncate">
                  {userName || userEmail || "John Doe"}
                </p>
                <p className="text-xs text-[var(--muted)] leading-tight">
                  Pro Plan
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-[var(--muted)] group-hover:text-[var(--foreground)] transition-colors flex-shrink-0 opacity-0 group-hover:opacity-100" />
            </button>
          )}
        </div>

        {/* Toggle Button - positioned on the border */}
        <button
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          className="absolute -right-3 top-6 w-6 h-6 bg-[var(--secondary)] text-white rounded-full flex items-center justify-center hover:bg-[var(--secondary-hover)] transition-colors shadow-md border-2 border-white z-20"
          title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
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
                title="New Note"
              >
                <Plus className="w-7 h-7" />
              </button>
            </Link>
          ) : (
            <Link href="/notes/create">
              <button className="w-full flex items-center justify-center space-x-2 bg-[var(--primary)] text-white px-4 py-2 rounded-lg hover:bg-[var(--primary-hover)] transition-colors">
                <Plus className="w-4 h-4" />
                <span>New Note</span>
              </button>
            </Link>
          )}
        </div>

        <nav className="px-3 space-y-1 flex-1 flex flex-col">
          <div className="flex-1">
            {!sidebarCollapsed && (
              <div className="mb-3">
                <h3 className="text-xs font-medium text-[var(--muted)] uppercase tracking-wider mb-2 px-2">
                  Workspace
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
                } bg-[var(--accent)] text-[var(--primary)] transition-all hover:shadow-sm`}
                title={sidebarCollapsed ? "Home" : ""}
              >
                <BarChart3
                  className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"}
                />
                {!sidebarCollapsed && (
                  <span className="text-sm font-medium">Home</span>
                )}
              </Link>
              <Link
                href="/notes/by-user"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } hover:bg-[var(--accent)] transition-all hover:shadow-sm`}
                title={sidebarCollapsed ? "All Notes" : ""}
              >
                <FileText
                  className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"}
                />
                {!sidebarCollapsed && (
                  <span className="text-sm">All Notes</span>
                )}
              </Link>
              <Link
                href="/notes/recyclebin"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } hover:bg-[var(--accent)] transition-all hover:shadow-sm`}
                title={sidebarCollapsed ? "Recycle Bin" : ""}
              >
                <Trash2 className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"} />
                {!sidebarCollapsed && (
                  <span className="text-sm">Recycle Bin</span>
                )}
              </Link>
              {/* Import Button */}
              <button
                type="button"
                className={`flex items-center w-full ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } hover:bg-[var(--accent)] transition-all hover:shadow-sm text-[var(--foreground)]`}
                title={sidebarCollapsed ? "Import" : "Import"}
                onClick={() => setShowImportModal(true)}
              >
                <Plus className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"} />
                {!sidebarCollapsed && <span className="text-sm">Import</span>}
              </button>
              {/* End Import Button */}
              <Link
              href="/atoms/all"
              className={`flex items-center ${sidebarCollapsed ? 'justify-center h-11 rounded-lg' : 'space-x-3 px-2 py-2 rounded-lg'} hover:bg-[var(--accent)] transition-all hover:shadow-sm`}
              title={sidebarCollapsed ? "All Atoms" : ""}
            >
              <Database className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"} />
              {!sidebarCollapsed && <span className="text-sm">All Atoms</span>}
            </Link>
            <Link
                href="#"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } hover:bg-[var(--accent)] transition-all hover:shadow-sm`}
                title={sidebarCollapsed ? "Knowledge Graph" : ""}
              >
                <Network className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"} />
                {!sidebarCollapsed && (
                  <span className="text-sm">Knowledge Graph</span>
                )}
              </Link>
              <Link
                href="/review/review-intro"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } hover:bg-[var(--accent)] transition-all hover:shadow-sm`}
                title={sidebarCollapsed ? "Recall Studio" : ""}
              >
                <Target className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"} />
                {!sidebarCollapsed && (
                  <span className="text-sm">Recall Studio</span>
                )}
              </Link>
              <Link
                href="/chatAI"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } hover:bg-[var(--accent)] transition-all hover:shadow-sm`}
                title={sidebarCollapsed ? "Chat AI" : ""}
              >
                <MessageCircle
                  className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"}
                />
                {!sidebarCollapsed && <span className="text-sm">Chat AI</span>}
              </Link>
            </div>

            {!sidebarCollapsed && (
              <div className="mb-3 mt-6">
                <h3 className="text-xs font-medium text-[var(--muted)] uppercase tracking-wider mb-2 px-2">
                  Private
                </h3>
              </div>
            )}

            {/* Private Section */}
            <div className="space-y-1 mt-4">
              <Link
                href="/review/atomDueReview"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } hover:bg-[var(--accent)] transition-all relative hover:shadow-sm`}
                title={
                  sidebarCollapsed ? `Review Queue (${todayReviewCount})` : ""
                }
              >
                <Clock className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"} />
                {!sidebarCollapsed && (
                  <>
                    <span className="text-sm">Review Queue</span>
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
                title={sidebarCollapsed ? "Progress" : ""}
              >
                <TrendingUp
                  className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"}
                />
                {!sidebarCollapsed && <span className="text-sm">Progress</span>}
              </Link>
              <Link
                href="#"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } hover:bg-[var(--accent)] transition-all hover:shadow-sm`}
                title={sidebarCollapsed ? "Favorites" : ""}
              >
                <Star className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"} />
                {!sidebarCollapsed && (
                  <span className="text-sm">Favorites</span>
                )}
              </Link>
              <Link
                href="/logout"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } hover:bg-[var(--accent)] transition-all hover:shadow-sm`}
                title={sidebarCollapsed ? "Logout" : ""}
              >
                <LogOut className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"} />
                {!sidebarCollapsed && <span className="text-sm">Logout</span>}
              </Link>

              {/* Add new button */}
              {!sidebarCollapsed && (
                <Link
                  href="/notes/create"
                  className="flex items-center space-x-3 px-2 py-2 rounded-lg hover:bg-[var(--accent)] transition-all hover:shadow-sm text-[var(--muted)] hover:text-[var(--foreground)] group"
                >
                  <Plus className="w-4 h-4 group-hover:text-[var(--primary)]" />
                  <span className="text-sm">Add new</span>
                </Link>
              )}
            </div>
          </div>

          {/* Bottom section - Settings and other options */}
          <div className="pt-4 border-t border-[var(--border)]">
            <div className="space-y-1">
              <Link
                href="#"
                className={`flex items-center ${
                  sidebarCollapsed
                    ? "justify-center h-11 rounded-lg"
                    : "space-x-3 px-2 py-2 rounded-lg"
                } hover:bg-[var(--accent)] transition-all hover:shadow-sm`}
                title={sidebarCollapsed ? "Settings" : ""}
              >
                <Settings
                  className={sidebarCollapsed ? "w-5 h-5" : "w-4 h-4"}
                />
                {!sidebarCollapsed && <span className="text-sm">Settings</span>}
              </Link>
            </div>
          </div>
        </nav>
        {/* End of sidebar content */}
      </aside>
      {showImportModal && renderImportModal()}
    </>
  );
}
