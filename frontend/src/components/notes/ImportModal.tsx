import { useState, useRef } from "react";
import { Plus, FileText } from "lucide-react";

interface ImportModalProps {
  open: boolean;
  onClose: () => void;
  onImportSuccess?: (content: string, format: string) => void;
}

const API_URL = process.env.NEXT_PUBLIC_EXPORT_NOTE_API || "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com";

export default function ImportModal({ open, onClose, onImportSuccess }: ImportModalProps) {
  const [importType, setImportType] = useState<"word" | "pdf" | "gdocs" | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [googleDocsList, setGoogleDocsList] = useState<{ id: string; name: string }[]>([]);
  const [showDocsList, setShowDocsList] = useState(false);

  // Google Picker constants
  // const CLIENT_ID = "916500698287-g6987pu1vp5uvi51tklkrukcmn8ets00.apps.googleusercontent.com";
  // const SCOPES = "openid email profile https://www.googleapis.com/auth/documents.readonly https://www.googleapis.com/auth/drive.readonly";

  // Google login
  const handleGoogleLogin = async (): Promise<string | null> => {
    if (typeof window === "undefined") return null;
    const maybeGapi = (window as unknown as { gapi?: unknown }).gapi;
    if (!maybeGapi || typeof maybeGapi !== "object") return null;
    // Type guard for gapi.auth2
    const gapi = maybeGapi as { auth2?: { getAuthInstance: () => { signIn: () => Promise<{ getAuthResponse: () => { access_token: string } }> } } };
    if (!gapi.auth2 || typeof gapi.auth2.getAuthInstance !== "function") return null;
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
        onImportSuccess?.(data.content, data.format || "plain");
        onClose();
      } else {
        setError(data.message || "Import failed");
      }
    } catch {
      setError("Import failed");
    }
    setLoading(false);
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
        onImportSuccess?.(String(result.content ?? ""), result.format || "plain");
        onClose();
      } else {
        setError(result.message || "Import failed");
      }
    } catch {
      setError("Import failed");
    }
    setLoading(false);
    setShowDocsList(false);
  };

  if (!open) return null;

  return (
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
          onClick={onClose}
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
} 