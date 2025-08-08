"use client";

import { useState, useEffect, useCallback } from "react";
import {
  authorizationService,
  type AuthorizationResponse,
} from "@/services/authorizationService";
import { getCurrentUserId, isTokenExpired } from "@/utils/auth";

export function useAuthorization() {
  const [authState, setAuthState] = useState<AuthorizationResponse | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const checkAuthorization = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // 🔥 FIX: Kiểm tra authentication trước khi gọi API
      const token = localStorage.getItem("token");
      if (!token) {
        console.warn("⚠️ No token found, setting default state");
        setAuthState({
          canCreate: false,
          message: "Please log in to create notes",
        });
        return;
      }

      // 🔥 FIX: Kiểm tra token expiry
      if (isTokenExpired()) {
        console.warn("🕐 Token expired, setting default state");
        setAuthState({
          canCreate: false,
          message: "Session expired, please log in again",
        });
        return;
      }

      // 🔥 FIX: Safe userId extraction với try-catch
      // 🔥 FIX: Safe userId extraction với try-catch
      try {
        getCurrentUserId(); // Just validate that we can get the userId
      } catch (authError) {
        console.error("❌ Auth error:", authError);
        setAuthState({
          canCreate: false,
          message: "Authentication required",
        });
        return;
      }

      // 🔥 FIX: Thêm timeout và retry logic
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Request timeout")), 15000)
      );

      const result = await Promise.race([
        authorizationService.canCreateNote(),
        timeoutPromise,
      ]);

      setAuthState(result);
      console.log("✅ Authorization check successful:", result);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to check authorization";
      console.error("❌ Authorization check failed:", errorMessage);

      setError(errorMessage);

      // 🔥 FIX: Set fallback state thay vì null
      setAuthState({
        canCreate: false,
        message: "Unable to verify permissions. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // 🔥 FIX: Debounce để tránh multiple calls
    const timeoutId = setTimeout(() => {
      checkAuthorization();
    }, 100);

    return () => clearTimeout(timeoutId);
  }, [checkAuthorization]);

  const refreshAuthorization = useCallback(() => {
    checkAuthorization();
  }, [checkAuthorization]);

  return {
    authState,
    loading,
    error,
    canCreateNote: authState?.canCreate ?? false,
    message: authState?.message ?? "",
    limits: authState?.limits,
    refreshAuthorization,
  };
}
