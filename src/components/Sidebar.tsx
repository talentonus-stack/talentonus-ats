"use client"

import { useEffect, useRef } from "react"
import Link from "next/link"
import Image from "next/image"
import { usePathname, useRouter } from "next/navigation"
import { Users, Briefcase, UserCheck, LayoutDashboard, LogOut, FileText, UserPlus, Building2, IndianRupee, Wallet, KeyRound, Settings, CalendarDays } from "lucide-react"
import { signOut, useSession } from "next-auth/react"

const adminNavigation = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Companies", href: "/companies", icon: Building2 },
  { name: "Placements", href: "/placements", icon: IndianRupee },
  { name: "Recruiter Payouts", href: "/recruiter-payments", icon: Wallet },
  { name: "Jobs", href: "/jobs", icon: Briefcase },
  { name: "Candidates", href: "/candidates", icon: Users },
  { name: "Applications", href: "/applications", icon: FileText },
  { name: "Interviews", href: "/interviews", icon: CalendarDays },
  { name: "Recruiters", href: "/recruiters", icon: UserPlus },
  { name: "Users", href: "/users", icon: UserCheck },
  { name: "Password Reset", href: "/password-resets", icon: KeyRound },
  { name: "Settings", href: "/settings", icon: Settings },
]

const recruiterNavigation = [
  { name: "Dashboard", href: "/recruiter", icon: LayoutDashboard },
  { name: "Job Openings", href: "/recruiter/jobs", icon: Briefcase },
  { name: "My Candidates", href: "/recruiter/candidates", icon: Users },
  { name: "Interviews", href: "/recruiter/interviews", icon: CalendarDays },
  { name: "My Profile", href: "/recruiter/profile", icon: UserCheck },
]

const associatePartnerNavigation = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Companies", href: "/companies", icon: Building2 },
  { name: "Placements", href: "/placements", icon: IndianRupee },
  { name: "Recruiter Payouts", href: "/recruiter-payments", icon: Wallet },
  { name: "Jobs", href: "/jobs", icon: Briefcase },
  { name: "Candidates", href: "/candidates", icon: Users },
  { name: "Applications", href: "/applications", icon: FileText },
  { name: "Interviews", href: "/interviews", icon: CalendarDays },
  { name: "Recruiters", href: "/recruiters", icon: UserPlus },
  { name: "My Earnings", href: "/recruiter/earnings", icon: IndianRupee },
]

import { Headset, MessageCircle, Ticket } from "lucide-react"
const WHATSAPP_SUPPORT_URL = "https://wa.me/918238042567"

const PREFETCH_HOVER_DELAY_MS = 120
const PREFETCH_COOLDOWN_MS = 10000
const getNowMs = () => Date.now()

export default function Sidebar({
  onSupportClick,
  initialRole,
}: {
  onSupportClick?: () => void
  initialRole?: string
}) {
  const pathname = usePathname()
  const router = useRouter()
  const { data: session } = useSession()
  const prefetchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const prefetchedAtRef = useRef<Map<string, number>>(new Map())

  useEffect(() => {
    return () => {
      if (prefetchTimerRef.current) {
        clearTimeout(prefetchTimerRef.current)
        prefetchTimerRef.current = null
      }
    }
  }, [])

  const cancelIntentPrefetch = () => {
    if (prefetchTimerRef.current) {
      clearTimeout(prefetchTimerRef.current)
      prefetchTimerRef.current = null
    }
  }

  const scheduleIntentPrefetch = (href: string, immediate = false) => {
    if (pathname === href) return
    const now = getNowMs()
    const lastPrefetched = prefetchedAtRef.current.get(href)
    if (lastPrefetched && now - lastPrefetched < PREFETCH_COOLDOWN_MS) {
      return
    }

    cancelIntentPrefetch()

    if (immediate) {
      prefetchedAtRef.current.set(href, now)
      router.prefetch(href)
      return
    }

    prefetchTimerRef.current = setTimeout(() => {
      prefetchTimerRef.current = null
      prefetchedAtRef.current.set(href, getNowMs())
      router.prefetch(href)
    }, PREFETCH_HOVER_DELAY_MS)
  }
  const isRecruiterRoute = pathname === "/recruiter" || pathname?.startsWith("/recruiter/")
  const liveRole = (session?.user as { role?: string } | undefined)?.role
  const role = liveRole ?? (isRecruiterRoute && initialRole === "RECRUITER" ? "RECRUITER" : undefined)
  const isAdmin = role === "ADMIN"
  const isRecruiter = role === "RECRUITER"
  const isAssociatePartner = role === "ASSOCIATE_PARTNER"
  const isPartnerOrRecruiter = isRecruiter || isAssociatePartner

  const navigation = role === "RECRUITER" ? recruiterNavigation : (role === "ASSOCIATE_PARTNER" ? associatePartnerNavigation : adminNavigation)

  return (
    <div className={`flex h-screen w-64 flex-col border-r relative overflow-hidden border-[#262626] bg-[#0D0D0D] ${
      isAdmin
        ? "text-[#F5F5F5]"
        : "text-[#FFFFFF]"
    }`}>
      {/* Subtle top glow */}
      <div className={`absolute top-0 left-0 right-0 h-32 opacity-5 blur-[80px] pointer-events-none ${isPartnerOrRecruiter ? "hidden" : "bg-[#D91035]"}`}></div>

      <div className="flex h-36 items-center justify-center border-b border-[#262626] px-4 py-4 relative z-10">
        <div className="flex flex-col items-center justify-center w-full h-full">
          {isAdmin ? (
            <>
              <div className="flex h-[104px] w-full max-w-[208px] shrink-0 items-center justify-center px-2">
                <Image
                  src="/admin/talentonus-logo.png"
                  alt="Talentonus Logo"
                  width={1024}
                  height={576}
                  className="h-full w-auto max-w-full object-contain"
                  style={{ filter: "brightness(0) invert(0.9608)" }}
                  priority
                />
              </div>
              <span className="mt-2 text-[10px] font-medium text-[#F5F5F5] uppercase tracking-[0.2em]">
                ATS Admin
              </span>
            </>
          ) : (
            <>
              <div className="flex h-[104px] w-full max-w-[208px] shrink-0 items-center justify-center px-2">
                <Image
                  src="/admin/talentonus-logo.png"
                  alt="Talentonus Logo"
                  width={1024}
                  height={576}
                  className="h-full w-auto max-w-full object-contain"
                  style={{ filter: "brightness(0) invert(0.9608)" }}
                  priority
                />
              </div>
              <span className="mt-2 text-[10px] font-medium text-[#FFFFFF] uppercase tracking-[0.2em]">
                {isRecruiter ? "Recruiter Portal" : (isAssociatePartner ? "Associate Partner" : "ATS Admin")}
              </span>
            </>
          )}
        </div>
      </div>

      <nav className="flex-1 space-y-2 px-4 py-6 overflow-y-auto relative z-10 sidebar-scrollbar pb-24">
        {navigation.map((item) => {
          const isActive = pathname === item.href || (item.href !== "/" && item.href !== "/recruiter" && pathname?.startsWith(item.href))
          const linkStateClass = isAdmin
            ? isActive
              ? "bg-[#D91035] text-[#F5F5F5] shadow-sm scale-[1.02]"
              : "text-[#F5F5F5] hover:bg-[#262626] hover:text-[#F5F5F5]"
            : isActive
              ? "bg-[#D91035] text-[#FFFFFF] shadow-sm scale-[1.02]"
              : "text-[#FFFFFF] hover:bg-[#262626] hover:text-[#FFFFFF]"
          const iconStateClass = isAdmin
            ? isActive
              ? "text-[#F5F5F5]"
              : "text-[#F5F5F5] group-hover:text-[#D91035]"
            : "text-[#FFFFFF]"

          return (
            <Link
              key={item.name}
              href={item.href}
              prefetch={false}
              onMouseEnter={() => scheduleIntentPrefetch(item.href)}
              onMouseLeave={cancelIntentPrefetch}
              onFocus={() => scheduleIntentPrefetch(item.href, true)}
              onBlur={cancelIntentPrefetch}
              className={`group flex items-center rounded-xl px-3 py-3 text-sm font-medium transition-all duration-200 ${linkStateClass}`}
            >
              <item.icon
                className={`mr-3 h-5 w-5 flex-shrink-0 transition-colors duration-200 ${iconStateClass}`}
                aria-hidden="true"
              />
              {item.name}
            </Link>
          )
        })}

        {role && ["RECRUITER", "ASSOCIATE_PARTNER"].includes(role) && (
          <div className="pt-2">
            <div className="group relative">
              <button
                className="w-full flex items-center rounded-xl px-3 py-3 text-sm font-medium transition-all duration-200 text-[#FFFFFF] hover:bg-[#262626] hover:text-[#FFFFFF]"
              >
                <Headset className="mr-3 h-5 w-5 flex-shrink-0 transition-colors text-[#FFFFFF]" />
                Support
              </button>

              {/* Dropdown - absolute positioned above the button (compact popover) */}
              <div className="absolute bottom-full left-0 mb-2 w-full rounded-xl border shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 overflow-hidden bg-[#1A1A1A] border-[#262626]">
                <a
                  href={WHATSAPP_SUPPORT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 px-4 py-3 text-sm font-medium transition-colors border-b border-[#262626] text-[#FFFFFF] hover:bg-[#0D0D0D] hover:text-[#D91035]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Chat on WhatsApp
                </a>
                <button
                  onClick={onSupportClick}
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium transition-colors text-left text-[#FFFFFF] hover:bg-[#0D0D0D] hover:text-[#D91035]"
                >
                  <Ticket className="h-4 w-4" />
                  Raise a Ticket
                </button>
              </div>
            </div>
          </div>
        )}
      </nav>

      <div className="border-t border-[#262626] p-4 relative z-10 bg-[#0D0D0D]">
        <button
          onClick={() => signOut({ callbackUrl: role && ["RECRUITER", "ASSOCIATE_PARTNER"].includes(role) ? '/recruiter-login' : '/login' })}
          className={`group flex w-full items-center rounded-xl px-3 py-3 text-sm font-medium transition-all duration-200 ${
            isAdmin
              ? "text-[#F5F5F5] hover:bg-[#262626] hover:text-[#F5F5F5]"
              : "text-[#FFFFFF] hover:bg-[#262626] hover:text-[#FFFFFF]"
          }`}
        >
          <LogOut
            className={`mr-3 h-5 w-5 flex-shrink-0 transition-colors ${
              isAdmin
                ? "text-[#F5F5F5] group-hover:text-[#D91035]"
                : "text-[#FFFFFF]"
            }`}
          />
          Logout
        </button>
      </div>
    </div>
  )
}
