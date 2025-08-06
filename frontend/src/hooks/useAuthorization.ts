"use client";

import { useState, useEffect } from "react";
import { authorizationService, type AuthorizationResponse } from "@/services/authorizationService";

export function useAuthorization() {
  const [authState, setAuthState] = useState<AuthorizationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const checkAuthorization = async () => {
    try {
      setLoading(true);
      setError(null);
      const result = await authorizationService.canCreateNote();
      setAuthState(result);
    } catch (err) {
      setError("Failed to check authorization");
      console.error("Authorization check failed:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkAuthorization();
  }, []);

  const refreshAuthorization = () => {
    checkAuthorization();
  };

  return {
    authState,
    loading,
    error,
    canCreateNote: authState?.canCreate ?? false,
    message: authState?.message ?? "",
    limits: authState?.limits,
    refreshAuthorization
  };
} 