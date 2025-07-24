import axios from "axios";
import { API_URL } from "./URIB";
import { jwtDecode } from "jwt-decode";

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
    const decoded: any = jwtDecode(token);
    return decoded.email || null;
  } catch {
    return null;
  }
}

export default axiosInstance;
