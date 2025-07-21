// hooks/useAuth.ts
// Tạo file hooks/useAuth.ts và copy toàn bộ nội dung này vào

import { useState, useEffect } from "react";
import { jwtDecode } from "jwt-decode";
import { JwtPayload } from "../types/chat.types";
export const useAuth = () => {
  const [userId, setUserId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // useEffect only runs on the client side, so localStorage is always available here
    const token = localStorage.getItem("token");
    if (!token) {
      setIsLoading(false);
      return;
    }

    try {
      const decoded: JwtPayload = jwtDecode(token);
      setUserId(decoded.sub);
    } catch (error) {
      console.error("Token decode error:", error);
      alert("Invalid token. Please login again.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { 
    userId, 
    isLoading 
  };
};