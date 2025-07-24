import axios from "axios";
import { API_URL } from "./URIB";
import { jwtDecode } from "jwt-decode";
import { JwtPayload as BaseJwtPayload } from "@/app/chatAI/types/chat.types";

interface JwtPayload extends BaseJwtPayload {
  email?: string;
  firstname?: string;
  lastname?: string;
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

export default axiosInstance;
