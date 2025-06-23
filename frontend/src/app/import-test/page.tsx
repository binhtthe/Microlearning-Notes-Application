"use client";
import React, { useRef, useState, useEffect } from "react";
import { API_URL } from "@/API/URIB";

type GapiAuth2 = {
  auth2: {
    getAuthInstance: () => {
      signIn: () => Promise<unknown>;
      getAuthResponse: () => { access_token: string };
    };
  };
  load: (lib: string, callback: () => void) => void;
};

type GoogleUser = {
  getAuthResponse: () => { access_token: string };
};

declare global {
  interface Window {
    gapi: unknown;
  }
}

const CLIENT_ID = "916500698287-g6987pu1vp5uvi51tklkrukcmn8ets00.apps.googleusercontent.com";
const SCOPES = "openid email profile https://www.googleapis.com/auth/documents.readonly https://www.googleapis.com/auth/drive.readonly";
const PICKER_API_KEY = "AIzaSyA9fDke123I-OX5oo4L2GRpNGrGFlWyruQ";

// Xóa hoặc comment lại GoogleDocFile nếu không dùng
// interface GoogleDocFile {
//   id: string;
//   name: string;
//   modifiedTime: string;
// }

// Thêm type cho dữ liệu Google Picker
interface GooglePickerDoc {
  id: string;
}
interface GooglePickerData {
  action: string;
  docs?: GooglePickerDoc[];
}

// Thêm type cho window
type WindowWithGapiGoogle = {
  gapi?: unknown;
  google?: unknown;
} & Window;

// Thêm type cho Google Picker
type GooglePicker = {
  picker: {
    DocsView: new () => {
      setIncludeFolders: (b: boolean) => unknown;
      setMimeTypes: (s: string) => unknown;
      setSelectFolderEnabled: (b: boolean) => unknown;
    };
    PickerBuilder: new () => {
      addView: (v: unknown) => unknown;
      setOAuthToken: (t: string) => unknown;
      setDeveloperKey: (k: string) => unknown;
      setCallback: (cb: (data: unknown) => void) => unknown;
      build: () => { setVisible: (b: boolean) => void };
    };
  };
};

const ImportTestPage = () => {
  const [showModal, setShowModal] = useState(false);
  const [importType, setImportType] = useState<"word" | "pdf" | "gdocs" | null>(null);
  const [loading, setLoading] = useState(false);
  const [content, setContent] = useState("");
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  // const [googleDocs, setGoogleDocs] = useState<GoogleDocFile[]>([]);
  // const [showDocsList, setShowDocsList] = useState(false);

  // Khởi tạo Google API khi load trang (chỉ trên client)
  useEffect(() => {
    if (typeof window === "undefined") return;
    import("gapi-script").then(({ gapi }) => {
      function start() {
        gapi.auth2.init({
          client_id: CLIENT_ID,
          scope: SCOPES,
        });
      }
      gapi.load("auth2", start);
      window.gapi = gapi;
    });
  }, []);

  // Hàm đăng nhập Google
  const handleGoogleLogin = async (): Promise<string | null> => {
    if (typeof window === "undefined" || !window.gapi) return null;
    const gapi = window.gapi as GapiAuth2;
    const auth2 = gapi.auth2.getAuthInstance();
    try {
      const user = await auth2.signIn();
      const token = (user as GoogleUser).getAuthResponse().access_token;
      setGoogleToken(token);
      return token;
    } catch {
      alert("Đăng nhập Google thất bại!");
      return null;
    }
  };

  // Handler cho import file Word/PDF
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError("");
    setContent("");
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
      if (data.success) setContent(data.content);
      else setError(data.message || "Import failed");
    } catch {
      setError("Import failed");
    }
    setLoading(false);
    setShowModal(false);
  };

  // Thêm hàm load Google Picker script
  function loadPickerScript() {
    return new Promise<void>((resolve) => {
      if (document.getElementById("google-picker")) return resolve();
      const script = document.createElement("script");
      script.id = "google-picker";
      script.src = "https://apis.google.com/js/api.js";
      script.onload = () => resolve();
      document.body.appendChild(script);
    });
  }

  // Handler cho import Google Docs (dùng Google Picker)
  const handleImportGoogleDocs = async () => {
    setError("");
    setLoading(true);
    // Nếu chưa đăng nhập Google, đăng nhập trước rồi mới mở picker
    let token = googleToken;
    if (!token) {
      token = await handleGoogleLogin();
      if (!token) {
        setError("Bạn cần đăng nhập Google để sử dụng chức năng này!");
        setLoading(false);
        setShowModal(false);
        return;
      }
    }
    await loadPickerScript();
    const gapi = (window as WindowWithGapiGoogle).gapi as { load: (lib: string, cb: () => void) => void };
    gapi.load("picker", () => {
      const google = (window as WindowWithGapiGoogle).google as GooglePicker;
      const view = new google.picker.DocsView() as {
        setIncludeFolders: (b: boolean) => unknown;
        setMimeTypes: (s: string) => unknown;
        setSelectFolderEnabled: (b: boolean) => unknown;
      };
      view.setIncludeFolders(false);
      view.setMimeTypes("application/vnd.google-apps.document");
      view.setSelectFolderEnabled(false);
      const pickerBuilder = new google.picker.PickerBuilder() as {
        addView: (v: unknown) => unknown;
        setOAuthToken: (t: string) => unknown;
        setDeveloperKey: (k: string) => unknown;
        setCallback: (cb: (data: unknown) => void) => unknown;
        build: () => { setVisible: (b: boolean) => void };
      };
      pickerBuilder.addView(view);
      pickerBuilder.setOAuthToken(token);
      pickerBuilder.setDeveloperKey(PICKER_API_KEY);
      pickerBuilder.setCallback(async (data: unknown) => {
        const pickerData = data as GooglePickerData;
        if (
          pickerData &&
          pickerData.action === 'picked' &&
          Array.isArray(pickerData.docs) && pickerData.docs.length > 0
        ) {
          const fileId = pickerData.docs[0].id;
          setLoading(true);
          try {
            const res = await fetch(`${API_URL}/notes/import-from-google-docs`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ documentId: fileId, accessToken: token }),
            });
            const result = await res.json();
            if (result.success) setContent(result.content);
            else setError(result.message || "Import failed");
          } catch {
            setError("Import failed");
          }
          setLoading(false);
          setShowModal(false);
        }
      });
      const picker = pickerBuilder.build();
      picker.setVisible(true);
      setLoading(false);
      setShowModal(false);
    });
  };

  // Hiển thị modal chọn loại import
  const renderModal = () => (
    <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-lg p-6 min-w-[300px]">
        <h2 className="text-lg font-semibold mb-4">Chọn loại tài liệu để import</h2>
        <div className="flex flex-col gap-3">
          <button
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
            onClick={() => {
              setImportType("word");
              setTimeout(() => fileInputRef.current?.click(), 100);
            }}
          >
            Import Word
          </button>
          <button
            className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600"
            onClick={() => {
              setImportType("pdf");
              setTimeout(() => fileInputRef.current?.click(), 100);
            }}
          >
            Import PDF
          </button>
          <button
            className="px-4 py-2 bg-yellow-500 text-white rounded hover:bg-yellow-600"
            onClick={handleImportGoogleDocs}
          >
            Import Google Docs
          </button>
        </div>
        <button
          className="mt-6 px-4 py-2 bg-gray-300 rounded hover:bg-gray-400 w-full"
          onClick={() => setShowModal(false)}
        >
          Đóng
        </button>
        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept={importType === "word" ? ".doc,.docx" : importType === "pdf" ? ".pdf" : undefined}
          style={{ display: "none" }}
          onChange={handleFileChange}
        />
      </div>
    </div>
  );

  return (
    <div className="max-w-2xl mx-auto py-10 px-4">
      <h1 className="text-2xl font-bold mb-6">Test Import Tài Liệu</h1>
      <button
        className="px-6 py-3 bg-blue-600 text-white rounded-lg shadow hover:bg-blue-700"
        onClick={() => setShowModal(true)}
        disabled={loading}
      >
        Import
      </button>
      {showModal && renderModal()}
      <div className="mt-8">
        {loading && <div className="text-blue-600">Đang import...</div>}
        {error && <div className="text-red-600">{error}</div>}
        {content && (
          <div className="bg-gray-100 p-4 rounded mt-4 whitespace-pre-wrap">
            <h2 className="font-semibold mb-2">Nội dung tài liệu:</h2>
            {content}
          </div>
        )}
      </div>
    </div>
  );
};

export default ImportTestPage; 