"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import { gsap } from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import {
  Gift,
  Award,
  Star,
  Zap,
  ChevronRight,
  Loader2,
  CheckCircle,
  Coins,
  Flame,
  AlertCircle,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { toast } from "sonner"
import {
  dailyLoginBonusService,
  type DailyLoginStatus,
} from "@/services/rewards/dailyLoginBonusService"

gsap.registerPlugin(ScrollTrigger)

// ── Static reward cards (non-interactive) ──────────────────────────────────
const staticRewards = [
  {
    title: "Trading Milestones",
    description: "Unlock exclusive badges by reaching trade volume goals.",
    icon: <Award className="w-8 h-8 text-blue-400" />,
    color: "from-blue-500/20 to-cyan-500/20",
    border: "group-hover:border-blue-500/50",
  },
  {
    title: "Community Quests",
    description: "Participate in governance and events to win tokens.",
    icon: <Star className="w-8 h-8 text-yellow-400" />,
    color: "from-yellow-500/20 to-orange-500/20",
    border: "group-hover:border-yellow-500/50",
  },
  {
    title: "Referral Program",
    description: "Invite friends and earn 5% of their trading fees forever.",
    icon: <Zap className="w-8 h-8 text-pink-400" />,
    color: "from-pink-500/20 to-rose-500/20",
    border: "group-hover:border-pink-500/50",
  },
]

// ── Daily Login Bonus card — fully dynamic ─────────────────────────────────
function DailyLoginCard() {
  const [status, setStatus] = useState<DailyLoginStatus | null>(null)
  const [loadingStatus, setLoadingStatus] = useState(true)
  const [claiming, setClaiming] = useState(false)
  const [justClaimed, setJustClaimed] = useState(false)

  const fetchStatus = useCallback(async () => {
    setLoadingStatus(true)
    const result = await dailyLoginBonusService.getStatus()
    if (result.ok) setStatus(result.data)
    setLoadingStatus(false)
  }, [])

  useEffect(() => {
    fetchStatus()
  }, [fetchStatus])

  const handleClaim = async () => {
    if (!status?.eligible || claiming) return
    setClaiming(true)

    const result = await dailyLoginBonusService.claim()

    if (result.ok) {
      setStatus((prev) =>
        prev
          ? {
              ...prev,
              eligible: false,
              currentStreak: result.data.currentStreak,
              lastClaimDate: new Date().toISOString().slice(0, 10),
            }
          : prev
      )
      setJustClaimed(true)
      toast.success(`+${result.data.rewardAmount} points claimed!`, {
        description: result.data.message,
      })
    } else if (result.status === 409) {
      toast.info("Already claimed today", { description: result.error })
      await fetchStatus()
    } else {
      toast.error("Claim failed", { description: result.error })
    }

    setClaiming(false)
  }

  const alreadyClaimed = !status?.eligible
  const streak = status?.currentStreak ?? 0
  const amount = status?.rewardAmount ?? 10

  return (
    <Card className="reward-card group bg-gray-900/50 backdrop-blur-sm border-gray-800 transition-all duration-300 hover:transform hover:-translate-y-2 hover:shadow-2xl group-hover:border-purple-500/50">
      <CardContent className="p-6 h-full flex flex-col items-center text-center relative overflow-hidden">
        {/* Gradient background on hover */}
        <div className="absolute inset-0 bg-gradient-to-br from-purple-500/20 to-indigo-500/20 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

        {/* Icon */}
        <div className="relative z-10 bg-gray-900 p-4 rounded-full mb-4 group-hover:bg-gray-800 transition-colors">
          <Gift className="w-8 h-8 text-purple-400" />
        </div>

        <h3 className="relative z-10 text-xl font-bold text-white mb-2">
          Daily Login Bonus
        </h3>

        {/* ── Dynamic status area ── */}
        {loadingStatus ? (
          <div className="relative z-10 flex items-center gap-2 text-gray-400 text-sm mt-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading…
          </div>
        ) : status === null ? (
          <p className="relative z-10 text-gray-400 text-sm mt-2">
            Earn {amount} XP daily just for checking in.
          </p>
        ) : alreadyClaimed ? (
          <div className="relative z-10 flex flex-col items-center gap-2 mt-1">
            <div className="flex items-center gap-1 text-green-400 text-sm font-medium">
              <CheckCircle className="h-4 w-4" />
              Claimed today!
            </div>
            {streak > 0 && (
              <div className="flex items-center gap-1 text-orange-400 text-xs">
                <Flame className="h-3 w-3" />
                {streak}-day streak
              </div>
            )}
            <p className="text-gray-500 text-xs">
              Come back tomorrow for +{amount} more
            </p>
          </div>
        ) : (
          <div className="relative z-10 flex flex-col items-center gap-3 mt-1 w-full">
            <div className="flex items-center gap-2 text-yellow-400 text-sm">
              <Coins className="h-4 w-4" />
              <span className="font-semibold">+{amount} points available</span>
            </div>
            {streak > 0 && (
              <div className="flex items-center gap-1 text-orange-400 text-xs">
                <Flame className="h-3 w-3" />
                {streak}-day streak — keep it going!
              </div>
            )}
            <Button
              size="sm"
              onClick={handleClaim}
              disabled={claiming}
              className="bg-purple-600 hover:bg-purple-700 text-white text-xs px-4 py-1.5 rounded-full transition-all w-full max-w-[140px]"
            >
              {claiming ? (
                <>
                  <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                  Claiming…
                </>
              ) : (
                <>
                  <Gift className="h-3 w-3 mr-1" />
                  Claim Now
                </>
              )}
            </Button>
          </div>
        )}

        {/* Just-claimed celebration */}
        {justClaimed && (
          <div className="absolute inset-0 flex items-center justify-center z-20 bg-black/30 backdrop-blur-sm pointer-events-none">
            <div className="text-center animate-in fade-in zoom-in-50 duration-300">
              <div className="w-12 h-12 bg-yellow-500 rounded-full flex items-center justify-center mx-auto mb-2 animate-bounce">
                <Coins className="h-6 w-6 text-white" />
              </div>
              <p className="text-sm font-bold text-white">+{amount} Points!</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ── Main section ───────────────────────────────────────────────────────────
export default function RewardsSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const cardsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".reward-card",
        { y: 50, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.8,
          stagger: 0.2,
          scrollTrigger: {
            trigger: cardsRef.current,
            start: "top 80%",
            toggleActions: "play none none reverse",
          },
        }
      )

      gsap.fromTo(
        ".reward-header",
        { y: 30, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.8,
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 80%",
          },
        }
      )
    }, sectionRef)

    return () => ctx.revert()
  }, [])

  return (
    <section
      ref={sectionRef}
      className="py-24 px-4 sm:px-6 lg:px-8 bg-black relative overflow-hidden"
    >
      {/* Background decoration */}
      <div className="absolute top-0 right-0 w-1/3 h-full bg-gradient-to-l from-purple-900/10 to-transparent pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-1/3 h-full bg-gradient-to-r from-blue-900/10 to-transparent pointer-events-none" />

      <div className="max-w-7xl mx-auto relative z-10">
        <div className="text-center mb-16 reward-header">
          <h2 className="text-4xl lg:text-5xl font-bold mb-6 text-white">
            Unlock{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-orange-500">
              Premium Rewards
            </span>
          </h2>
          <p className="text-xl text-gray-400 max-w-2xl mx-auto">
            Level up your Web3 journey. Complete quests, trade assets, and earn
            exclusive perks in the Zelario ecosystem.
          </p>
        </div>

        <div ref={cardsRef} className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          {/* Dynamic Daily Login Bonus card */}
          <DailyLoginCard />

          {/* Static reward cards */}
          {staticRewards.map((reward, index) => (
            <Card
              key={index}
              className={`reward-card group bg-gray-900/50 backdrop-blur-sm border-gray-800 transition-all duration-300 hover:transform hover:-translate-y-2 hover:shadow-2xl ${reward.border}`}
            >
              <CardContent className="p-6 h-full flex flex-col items-center text-center relative overflow-hidden">
                <div
                  className={`absolute inset-0 bg-gradient-to-br ${reward.color} opacity-0 group-hover:opacity-100 transition-opacity duration-500`}
                />
                <div className="relative z-10 bg-gray-900 p-4 rounded-full mb-6 group-hover:bg-gray-800 transition-colors">
                  {reward.icon}
                </div>
                <h3 className="relative z-10 text-xl font-bold text-white mb-3 group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-white group-hover:to-gray-300">
                  {reward.title}
                </h3>
                <p className="relative z-10 text-gray-400 text-sm leading-relaxed">
                  {reward.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="text-center reward-header opacity-0">
          <Button
            size="lg"
            className="group bg-white text-black hover:bg-gray-200 font-semibold px-8 py-6 rounded-full text-lg"
          >
            Start Earning
            <ChevronRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </Button>
        </div>
      </div>
    </section>
  )
}