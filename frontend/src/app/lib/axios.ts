import axios from "axios"
import { refreshToken } from "./auth"

const instance = axios.create({
  baseURL: "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com",
})

// Gắn token vào mỗi request
instance.interceptors.request.use(config => {
  const token = localStorage.getItem("token")
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Tự động refresh khi token hết hạn (401)
instance.interceptors.response.use(
  res => res,
  async err => {
    const originalRequest = err.config

    if (err.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true
      try {
        const newToken = await refreshToken()
        originalRequest.headers.Authorization = `Bearer ${newToken}`
        return instance(originalRequest)
      } catch (refreshError) {
        console.error("Refresh failed:", refreshError)
        localStorage.clear()
        window.location.href = "/login"
      }
    }

    return Promise.reject(err)
  }
)

export default instance
