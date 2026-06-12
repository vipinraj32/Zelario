import { NextRequest, NextResponse } from "next/server";

const REWARD_AMOUNT = 10;

type UserRewardRecord = {
  lastClaimDate: string | null;
  currentStreak: number;
  totalClaimed: number;
};

declare global {
  // eslint-disable-next-line no-var
  var __rewardStore: Map<string, UserRewardRecord> | undefined;
}

if (!global.__rewardStore) {
  global.__rewardStore = new Map();
}

const rewardStore = global.__rewardStore;

function todayUTC(): string {
  return new Date().toISOString().slice(0, 10);
}

function claimedToday(lastClaimDate: string | null): boolean {
  if (!lastClaimDate) return false;
  return lastClaimDate.slice(0, 10) === todayUTC();
}

function getOrCreate(userId: string): UserRewardRecord {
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

function serializeStatus(record: UserRewardRecord) {
  const eligible = !claimedToday(record.lastClaimDate);
  const next = new Date();

  if (!eligible) {
    next.setUTCDate(next.getUTCDate() + 1);
  }

  return {
    eligible,
    lastClaimDate: record.lastClaimDate,
    rewardAmount: REWARD_AMOUNT,
    currentStreak: record.currentStreak,
    nextClaimDate: next.toISOString().slice(0, 10),
  };
}
 

export async function GET(req: NextRequest) {
  // ── Real-backend proxy ───────────────────────────────────────────────────
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (apiUrl && process.env.NEXT_PUBLIC_DEMO_MODE === "false") {
    try {
      const upstream = await fetch(
        `${apiUrl}/api/user/points/checkin-status`,
        {
          headers: {
            Authorization: req.headers.get("authorization") ?? "",
            "Content-Type": "application/json",
          },
        }
      );
      const json = await upstream.json();
      // Normalise to the task-spec shape
      const data = json.data ?? json;
      return NextResponse.json({
        eligible: !data.hasCheckedInToday,
        lastClaimDate: data.lastCheckIn
          ? new Date(data.lastCheckIn).toISOString().slice(0, 10)
          : null,
        rewardAmount: REWARD_AMOUNT,
        currentStreak: data.currentStreak ?? 0,
        nextClaimDate: data.nextCheckInAvailable
          ? new Date(data.nextCheckInAvailable).toISOString().slice(0, 10)
          : todayUTC(),
      });
    } catch (err) {
      console.error("[rewards/daily-login] upstream error:", err);
      return NextResponse.json(
        { error: "Unable to reach upstream API" },
        { status: 502 }
      );
    }
  }
 
  // ── Demo / standalone mode ───────────────────────────────────────────────
  const userId = resolveUserId(req);
  if (!userId) {
    return NextResponse.json(
      { error: "Authentication required" },
      { status: 401 }
    );
  }

  const record = getOrCreate(userId);

  return NextResponse.json(serializeStatus(record));
}
 