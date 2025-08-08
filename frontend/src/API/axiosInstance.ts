import axios from "axios";
import { API_URL } from "./URIB";
import { jwtDecode } from "jwt-decode";
import { JwtPayload as BaseJwtPayload } from "@/app/chatAI/types/chat.types";
import { refreshToken } from "@/app/lib/auth";

interface JwtPayload extends BaseJwtPayload {
  email?: string;
  firstname?: string;
  lastname?: string;
  userid?: string;
  userId?: string;
  [key: string]: unknown;
}

// Tạo instance mà KHÔNG gán token ngay
const axiosInstance = axios.create({
  baseURL: API_URL,
});

// Thêm interceptor để chỉ gán token ở client-side
if (typeof window !== "undefined") {
  axiosInstance.interceptors.request.use(
    (config) => {
      const token = localStorage.getItem("token");
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    },
    (error) => Promise.reject(error)
  );

  // Thêm response interceptor để tự động refresh token
  axiosInstance.interceptors.response.use(
    (response) => response,
    async (error) => {
      const originalRequest = error.config;

      if (error.response?.status === 401 && !originalRequest._retry) {
        originalRequest._retry = true;
        try {
          const newToken = await refreshToken();
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return axiosInstance(originalRequest);
        } catch (refreshError) {
          console.error("Refresh failed:", refreshError);
          localStorage.clear();
          window.location.href = "/login";
        }
      }

      return Promise.reject(error);
    }
  );
}

// 🔄 Wrapper function cho fetch() với refresh token support
export async function fetchWithAuth(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  // Thêm token vào headers nếu có
  const token = localStorage.getItem("token");
  const headers = new Headers(options.headers);
  
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const fetchOptions: RequestInit = {
    ...options,
    headers
  };

  // Thực hiện request
  let response = await fetch(url, fetchOptions);

  // Nếu gặp 401, thử refresh token
  if (response.status === 401) {
    try {
      const newToken = await refreshToken();
      
      // Thử lại request với token mới
      headers.set("Authorization", `Bearer ${newToken}`);
      response = await fetch(url, fetchOptions);
    } catch (refreshError) {
      console.error("Refresh failed:", refreshError);
      localStorage.clear();
      window.location.href = "/login";
      throw new Error("Authentication failed");
    }
  }

  return response;
}

// 🔄 Wrapper function cho fetch() với full URL (tự động thêm base URL)
export async function apiFetch(
  endpoint: string,
  options: RequestInit = {}
): Promise<Response> {
  const fullUrl = endpoint.startsWith('http') ? endpoint : `${API_URL}${endpoint}`;
  return fetchWithAuth(fullUrl, options);
}

export function getCurrentUserEmail(): string | null {
  if (typeof window === "undefined") return null;
  const token = localStorage.getItem("token");
  if (!token) return null;
  try {
    const decoded = jwtDecode<JwtPayload>(token);
    return decoded.email || null;
  } catch {
    return null;
  }
}

export function getCurrentUserId(): string | null {
  if (typeof window === "undefined") return null;
  const token = localStorage.getItem("token");
  if (!token) return null;
  try {
    const decoded = jwtDecode<JwtPayload>(token);
    return typeof decoded.userid === 'string' ? decoded.userid : 
           typeof decoded.sub === 'string' ? decoded.sub : null;
  } catch (error) {
    console.error("❌ Lỗi decode JWT:", error);
    return null;
  }
}

export default axiosInstance;
