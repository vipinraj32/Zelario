"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { CheckCircle, Coins, Calendar, Flame, Loader2, AlertCircle } from "lucide-react"
import { toast } from "sonner"
import {
  dailyLoginBonusService,
  type DailyLoginStatus,
} from "@/services/rewards/dailyLoginBonusService"

const daysOfWeek = ["S", "M", "T", "W", "T", "F", "S"]

/** Build an array of day-numbers for the current month */
function buildMonthDays(): number[] {
  const now = new Date()
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  return Array.from({ length: days }, (_, i) => i + 1)
}

/** Today's day-of-month (local) */
function todayDOM(): number {
  return new Date().getDate()
}

export default function DailyCheckinCalendar() {
  const [status, setStatus] = useState<DailyLoginStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [claiming, setClaiming] = useState(false)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [showCoinAnimation, setShowCoinAnimation] = useState(false)
  // Track days checked-in this month from the lastClaimDate
  const [checkedInDays, setCheckedInDays] = useState<number[]>([])
  const [monthDays] = useState(buildMonthDays)
  const today = todayDOM()

  // ── Fetch current reward status ──────────────────────────────────────────
  const fetchStatus = useCallback(async () => {
    setLoading(true)
    setFetchError(null)
    const result = await dailyLoginBonusService.getStatus()
    if (result.ok) {
      setStatus(result.data)
      const now = new Date()
      const streak = result.data.currentStreak || 0
      const nextCheckedInDays: number[] = []

      if (result.data.lastClaimDate) {
        const last = new Date(result.data.lastClaimDate)
        for (let offset = streak - 1; offset >= 0; offset -= 1) {
          const checkInDate = new Date(last)
          checkInDate.setUTCDate(checkInDate.getUTCDate() - offset)

          if (
            checkInDate.getUTCMonth() === now.getUTCMonth() &&
            checkInDate.getUTCFullYear() === now.getUTCFullYear()
          ) {
            nextCheckedInDays.push(checkInDate.getUTCDate())
          }
        }
      }

      setCheckedInDays(nextCheckedInDays)
    } else {
      setFetchError(result.error)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    fetchStatus()
  }, [fetchStatus])

  // ── Claim handler ────────────────────────────────────────────────────────
  const handleCheckin = async () => {
    if (!status?.eligible || claiming) return
    setClaiming(true)

    const result = await dailyLoginBonusService.claim()

    if (result.ok) {
      const { rewardAmount, streakBonus, currentStreak, message } = result.data

      // Update local state immediately for snappy UX
      setStatus((prev) =>
        prev
          ? {
              ...prev,
              eligible: false,
              currentStreak,
              lastClaimDate: new Date().toISOString().slice(0, 10),
            }
          : prev
      )
      setCheckedInDays((prev) => (prev.includes(today) ? prev : [...prev, today]))

      // Coin animation
      setShowCoinAnimation(true)
      setTimeout(() => setShowCoinAnimation(false), 2000)

      toast.success(
        streakBonus > 0
          ? `🔥 ${currentStreak}-day streak! +${rewardAmount} points`
          : `+${rewardAmount} points earned!`,
        { description: message }
      )
    } else {
      // 409 = already claimed
      if (result.status === 409) {
        toast.info("Already claimed today", {
          description: result.error,
        })
        // Refresh so the UI reflects the real server state
        await fetchStatus()
      } else {
        toast.error("Check-in failed", { description: result.error })
      }
    }

    setClaiming(false)
  }

  // ── Loading skeleton ─────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 flex items-center justify-center min-h-[200px]">
        <Loader2 className="h-8 w-8 text-blue-500 animate-spin" />
      </div>
    )
  }

  // ── Error state ──────────────────────────────────────────────────────────
  if (fetchError) {
    return (
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-red-200 dark:border-red-800 shadow-sm p-6">
        <div className="flex items-start gap-3 text-red-600 dark:text-red-400">
          <AlertCircle className="h-5 w-5 mt-0.5 flex-shrink-0" />
          <div>
            <p className="font-semibold text-sm">Failed to load rewards</p>
            <p className="text-xs mt-1 text-slate-500 dark:text-slate-400">{fetchError}</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3 text-xs"
              onClick={fetchStatus}
            >
              Retry
            </Button>
          </div>
        </div>
      </div>
    )
  }

  const alreadyClaimed = !status?.eligible
  const streak = status?.currentStreak ?? 0
  const rewardAmount = status?.rewardAmount ?? 10

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm relative overflow-hidden">
      {/* Compact Header */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-700">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <Calendar className="h-4 w-4 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-white">Daily Check-in</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Earn {rewardAmount} points daily
              </p>
            </div>
          </div>
          <Button
            onClick={handleCheckin}
            disabled={alreadyClaimed || claiming}
            size="sm"
            className={cn(
              "transition-all",
              alreadyClaimed
                ? "bg-green-600 cursor-not-allowed opacity-80"
                : "bg-blue-600 hover:bg-blue-700"
            )}
          >
            {claiming ? (
              <Loader2 className="h-3 w-3 mr-1 animate-spin" />
            ) : (
              <Coins className="h-3 w-3 mr-1" />
            )}
            {alreadyClaimed ? "Done ✓" : claiming ? "Claiming…" : "Check In"}
          </Button>
        </div>
      </div>

      {/* Coin animation overlay */}
      {showCoinAnimation && (
        <div className="absolute inset-0 flex items-center justify-center z-10 bg-black/20 backdrop-blur-sm pointer-events-none">
          <div className="text-center">
            <div className="w-12 h-12 bg-yellow-500 rounded-full flex items-center justify-center mx-auto mb-2 animate-bounce">
              <Coins className="h-6 w-6 text-white animate-spin" />
            </div>
            <p className="text-sm font-semibold text-white">
              +{rewardAmount} Points!
            </p>
          </div>
        </div>
      )}

      <div className="p-4">
        {/* Calendar header */}
        <div className="grid grid-cols-7 gap-1 mb-2">
          {daysOfWeek.map((day, i) => (
            <div
              key={`${day}-${i}`}
              className="text-center text-xs font-medium text-slate-500 dark:text-slate-400 p-1"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Calendar grid — real data */}
        <div className="grid grid-cols-7 gap-1 mb-4">
          {monthDays.map((day) => {
            const isCheckedIn = checkedInDays.includes(day)
            const isToday = day === today

            return (
              <div
                key={day}
                className={cn(
                  "aspect-square flex items-center justify-center rounded text-xs font-medium transition-colors relative",
                  isToday && "ring-1 ring-blue-500",
                  isCheckedIn
                    ? "bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200"
                    : "hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400"
                )}
              >
                {day}
                {isCheckedIn && (
                  <div className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-green-500 rounded-full flex items-center justify-center">
                    <CheckCircle className="h-2 w-2 text-white" />
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Stats — from API */}
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="p-2 bg-slate-50 dark:bg-slate-700 rounded-lg">
            <div className="flex items-center justify-center space-x-1 mb-1">
              <Flame className="h-3 w-3 text-orange-500" />
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                {streak}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">Streak</p>
          </div>
          <div className="p-2 bg-slate-50 dark:bg-slate-700 rounded-lg">
            <div className="flex items-center justify-center space-x-1 mb-1">
              <CheckCircle className="h-3 w-3 text-green-500" />
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                {checkedInDays.length}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">This Month</p>
          </div>
          <div className="p-2 bg-slate-50 dark:bg-slate-700 rounded-lg">
            <div className="flex items-center justify-center space-x-1 mb-1">
              <Coins className="h-3 w-3 text-yellow-500" />
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                +{checkedInDays.length * rewardAmount}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">Earned</p>
          </div>
        </div>

        {/* Next claim info */}
        {alreadyClaimed && status?.nextClaimDate && (
          <p className="text-center text-xs text-slate-500 dark:text-slate-400 mt-3">
            Next claim available:{" "}
            <span className="font-medium text-blue-500">{status.nextClaimDate}</span>
          </p>
        )}
      </div>
    </div>
  )
}