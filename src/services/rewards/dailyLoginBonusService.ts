/**
 * dailyLoginBonusService
 *
 * Typed service layer for the Daily Login Bonus feature.
 * Calls the Next.js API routes at:
 *   GET  /api/rewards/daily-login          — reward status
 *   POST /api/rewards/daily-login/claim    — claim reward
 *
 * These routes work in both demo mode (in-process store) and real mode
 * (proxy to Express backend).  The service uses a plain `fetch` against
 * the same origin so it bypasses the demo-mode mock router intentionally —
 * the Next.js route IS the backend for this feature.
 */

// ── Types ──────────────────────────────────────────────────────────────────

/** Shape returned by GET /api/rewards/daily-login */
export interface DailyLoginStatus {
  /** Whether the user can claim today's reward right now */
  eligible: boolean;
  /** Last claim date (YYYY-MM-DD) or null if never claimed */
  lastClaimDate: string | null;
  /** Points awarded per successful claim */
  rewardAmount: number;
  /** Consecutive-day streak */
  currentStreak: number;
  /** Date (YYYY-MM-DD) when the next claim becomes available */
  nextClaimDate: string;
}

/** Shape returned by POST /api/rewards/daily-login/claim */
export interface DailyLoginClaimResult {
  success: true;
  message: string;
  rewardAmount: number;
  baseAmount: number;
  streakBonus: number;
  currentStreak: number;
  totalClaimed: number;
  claimedAt: string;
  nextClaimDate: string;
}

/** Shape of error responses */
export interface DailyLoginError {
  success: false;
  error: string;
  eligible?: boolean;
  nextClaimDate?: string;
}

export type DailyLoginStatusResult =
  | { ok: true; data: DailyLoginStatus }
  | { ok: false; error: string; status: number };

export type DailyLoginClaimResponse =
  | { ok: true; data: DailyLoginClaimResult }
  | { ok: false; error: string; status: number; nextClaimDate?: string };

// ── Helpers ────────────────────────────────────────────────────────────────

/** Retrieve the auth token from localStorage (mirrors the rest of the app). */
function getAuthHeaders(): HeadersInit {
  let token: string | null = null;
  if (typeof window !== "undefined") {
    token = localStorage.getItem("access_token");
  }
  return token
    ? { "Content-Type": "application/json", Authorization: `Bearer ${token}` }
    : { "Content-Type": "application/json" };
}

// ── Service ────────────────────────────────────────────────────────────────

export const dailyLoginBonusService = {
  /**
   * Fetch the current reward status for the authenticated user.
   * Never throws — returns a discriminated union.
   */
  async getStatus(): Promise<DailyLoginStatusResult> {
    try {
      const res = await fetch("/api/rewards/daily-login", {
        method: "GET",
        headers: getAuthHeaders(),
        cache: "no-store",
      });

      const json = await res.json();

      if (!res.ok) {
        return {
          ok: false,
          error: json.error ?? "Failed to fetch reward status",
          status: res.status,
        };
      }

      return { ok: true, data: json as DailyLoginStatus };
    } catch (err) {
      console.error("[dailyLoginBonusService.getStatus]", err);
      return {
        ok: false,
        error: "Network error — could not reach rewards API",
        status: 0,
      };
    }
  },

  /**
   * Claim today's Daily Login Bonus.
   * Returns 409 + helpful message if already claimed.
   * Never throws — returns a discriminated union.
   */
  async claim(): Promise<DailyLoginClaimResponse> {
    try {
      const res = await fetch("/api/rewards/daily-login/claim", {
        method: "POST",
        headers: getAuthHeaders(),
      });

      const json = await res.json();

      if (!res.ok) {
        const errBody = json as DailyLoginError;
        return {
          ok: false,
          error: errBody.error ?? "Claim failed",
          status: res.status,
          nextClaimDate: errBody.nextClaimDate,
        };
      }

      return { ok: true, data: json as DailyLoginClaimResult };
    } catch (err) {
      console.error("[dailyLoginBonusService.claim]", err);
      return {
        ok: false,
        error: "Network error — could not reach rewards API",
        status: 0,
      };
    }
  },
};