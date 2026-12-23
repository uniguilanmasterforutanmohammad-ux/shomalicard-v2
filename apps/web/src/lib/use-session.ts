"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  apiRequest,
  ApiError,
  clearSession,
  readAuthUser,
  saveAuthUser,
  type AuthUser,
} from "./api";

export function panelPathForRole(role?: string | null): string {
  switch (role) {
    case "ADMIN":
      return "/admin";
    case "BUSINESS":
      return "/business";
    default:
      return "/dashboard";
  }
}

export function displayNameForUser(user: AuthUser): string {
  if (user.identityVerifiedAt) {
    const fullName = [user.firstName, user.lastName]
      .filter(Boolean)
      .join(" ")
      .trim();
    return fullName || user.fullName;
  }
  return user.phone || user.fullName;
}

export function useSession() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);

  useEffect(() => {
    const cached = readAuthUser();
    if (cached) {
      setUser(cached);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    apiRequest<AuthUser>("/users/me")
      .then((data) => {
        if (!cancelled) {
          setUser(data);
          saveAuthUser(data);
          setUnauthorized(false);
        }
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          setUser(null);
          clearSession();
          setUnauthorized(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { user, loading, unauthorized };
}

export function useCurrentUser() {
  const router = useRouter();
  const { user, loading, unauthorized } = useSession();

  useEffect(() => {
    if (!loading && unauthorized) {
      router.replace("/login");
    }
  }, [loading, unauthorized, router]);

  return { user, loading };
}
