import { cookies } from "next/headers";

const API_URL = process.env.API_URL ?? "http://localhost:4000";

export async function serverGet<T>(path: string): Promise<T | null> {
  try {
    const cookieStore = await cookies();
    const cookieHeader = cookieStore.toString();
    const response = await fetch(`${API_URL}/api${path}`, {
      cache: "no-store",
      headers: cookieHeader ? { cookie: cookieHeader } : undefined,
    });
    if (!response.ok) {
      return null;
    }
    const json = (await response.json()) as { success: boolean; data?: T };
    return json.success ? (json.data ?? null) : null;
  } catch {
    return null;
  }
}

/**
 * Fetch a public (session-independent) API resource through Next's Data Cache.
 *
 * Unlike `serverGet`, this never reads cookies, so the response can be reused
 * across visitors for `revalidateSeconds` instead of hitting the API on every
 * request. Use it only for endpoints whose output does not depend on the
 * caller (categories, cities, home sections, ...).
 */
export async function serverGetPublic<T>(
  path: string,
  revalidateSeconds = 60,
): Promise<T | null> {
  try {
    const response = await fetch(`${API_URL}/api${path}`, {
      next: { revalidate: revalidateSeconds },
    });
    if (!response.ok) {
      return null;
    }
    const json = (await response.json()) as { success: boolean; data?: T };
    return json.success ? (json.data ?? null) : null;
  } catch {
    return null;
  }
}
