"use client";

import { useEffect, useState } from "react";
import { apiRequest, type BusinessAccess } from "./api";

export function useBusinessAccess(businessId?: string) {
  const [access, setAccess] = useState<BusinessAccess | undefined>(undefined);

  useEffect(() => {
    if (!businessId) {
      setAccess(undefined);
      return;
    }
    let cancelled = false;
    apiRequest<BusinessAccess>(`/businesses/mine/${businessId}/access`)
      .then((value) => {
        if (!cancelled) {
          setAccess(value);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAccess(undefined);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [businessId]);

  return access;
}
