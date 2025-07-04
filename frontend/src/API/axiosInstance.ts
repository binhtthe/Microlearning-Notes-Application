import axios from "axios";
import { API_URL } from "./URIB";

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

export default axiosInstance;
