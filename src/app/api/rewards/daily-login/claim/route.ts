/**
 * POST /api/rewards/daily-login/claim
 *
 * Processes a Daily Login Bonus claim.
 *
 * Validation:
 *   - User must be authenticated (Authorization header present)
 *   - User must not have already claimed today's reward
 *
 * Success response:
 * {
 *   success: true,
 *   message: "Reward claimed successfully",
 *   rewardAmount: 10,
 *   currentStreak: number,
 *   totalPoints: number,   — cumulative points in this session
 *   claimedAt: string      — ISO timestamp
 * }
 *
 * Error responses:
 *   401 — not authenticated
 *   409 — already claimed today
 */

import { NextRequest, NextResponse } from "next/server";

const REWARD_AMOUNT = 10;

function todayUTC(): string {
  return new Date().toISOString().slice(0, 10);
}

function claimedToday(lastClaimDate: string | null): boolean {
  if (!lastClaimDate) return false;
  return lastClaimDate.slice(0, 10) === todayUTC();
}

function isConsecutiveDay(lastClaimDate: string | null): boolean {
  if (!lastClaimDate) return false;
  const last = new Date(lastClaimDate);
  const yesterday = new Date();
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  return last.toISOString().slice(0, 10) === yesterday.toISOString().slice(0, 10);
}

// Shared in-process store (same module as GET route via Next.js module cache)
// We re-declare the map type here; Next.js compiles each route file separately,
// so we use a global symbol to share state between the two route handlers.

declare global {
  // eslint-disable-next-line no-var
  var __rewardStore: Map<string, {
    lastClaimDate: string | null;
    currentStreak: number;
    totalClaimed: number;
  }> | undefined;
}

if (!global.__rewardStore) {
  global.__rewardStore = new Map();
}
const rewardStore = global.__rewardStore;

function getOrCreate(userId: string) {
  if (!rewardStore.has(userId)) {
    rewardStore.set(userId, {
      lastClaimDate: null,
      currentStreak: 0,
      totalClaimed: 0,
    });
  }
  return rewardStore.get(userId)!;
}

function resolveUserId(req: NextRequest): string | null {
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "").trim();
  return token || null;
}

// ---------------------------------------------------------------------------
// POST handler
// ---------------------------------------------------------------------------
export async function POST(req: NextRequest) {
  // ── Auth check ────────────────────────────────────────────────────────────
  const userId = resolveUserId(req);
  if (!userId) {
    return NextResponse.json(
      { success: false, error: "Authentication required" },
      { status: 401 }
    );
  }

  // ── Real-backend proxy ────────────────────────────────────────────────────
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (apiUrl && process.env.NEXT_PUBLIC_DEMO_MODE === "false") {
    try {
      const upstream = await fetch(
        `${apiUrl}/api/user/points/daily-checkin`,
        {
          method: "POST",
          headers: {
            Authorization: req.headers.get("authorization") ?? "",
            "Content-Type": "application/json",
          },
        }
      );
      const json = await upstream.json();
      if (!upstream.ok) {
        return NextResponse.json(
          { success: false, error: json.error ?? json.message ?? "Claim failed" },
          { status: upstream.status }
        );
      }
      const data = json.data ?? json;
      return NextResponse.json({
        success: true,
        message: data.message ?? "Reward claimed successfully",
        rewardAmount: data.pointsAwarded ?? REWARD_AMOUNT,
        currentStreak: data.streakCount ?? 0,
        totalPoints: data.totalPoints ?? 0,
        claimedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error("[rewards/daily-login/claim] upstream error:", err);
      return NextResponse.json(
        { success: false, error: "Unable to reach upstream API" },
        { status: 502 }
      );
    }
  }

  // ── Demo / standalone mode ────────────────────────────────────────────────
  const record = getOrCreate(userId);

  // Idempotency guard — already claimed today
  if (claimedToday(record.lastClaimDate)) {
    return NextResponse.json(
      {
        success: false,
        error: "You have already claimed your daily reward today. Come back tomorrow!",
        eligible: false,
        nextClaimDate: (() => {
          const d = new Date();
          d.setUTCDate(d.getUTCDate() + 1);
          return d.toISOString().slice(0, 10);
        })(),
      },
      { status: 409 }
    );
  }

  // Calculate new streak
  const newStreak = isConsecutiveDay(record.lastClaimDate)
    ? record.currentStreak + 1
    : 1;

  // Persist update
  record.lastClaimDate = todayUTC();
  record.currentStreak = newStreak;
  record.totalClaimed += 1;
  rewardStore.set(userId, record);

  // Streak bonus: +5 pts every 7 days
  const streakBonus = newStreak % 7 === 0 ? 5 : 0;
  const totalAwarded = REWARD_AMOUNT + streakBonus;

  return NextResponse.json(
    {
      success: true,
      message:
        streakBonus > 0
          ? `🔥 ${newStreak}-day streak! Claimed ${totalAwarded} points (${REWARD_AMOUNT} base + ${streakBonus} streak bonus)`
          : "Reward claimed successfully",
      rewardAmount: totalAwarded,
      baseAmount: REWARD_AMOUNT,
      streakBonus,
      currentStreak: newStreak,
      totalClaimed: record.totalClaimed,
      claimedAt: new Date().toISOString(),
      nextClaimDate: (() => {
        const d = new Date();
        d.setUTCDate(d.getUTCDate() + 1);
        return d.toISOString().slice(0, 10);
      })(),
    },
    { status: 200 }
  );
}