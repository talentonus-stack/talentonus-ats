"use client"

import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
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

export default function Sidebar({ onSupportClick }: { onSupportClick?: () => void }) {
  const pathname = usePathname()
  const { data: session } = useSession()
  const role = (session?.user as any)?.role
  const isAdmin = role === "ADMIN"
  const isRecruiter = role === "RECRUITER"

  const navigation = role === "RECRUITER" ? recruiterNavigation : (role === "ASSOCIATE_PARTNER" ? associatePartnerNavigation : adminNavigation)

  return (
    <div className={`flex h-screen w-64 flex-col border-r relative overflow-hidden ${
      isAdmin
        ? "bg-[#0D0D0D] text-[#F5F5F5] border-border"
        : isRecruiter
          ? "bg-[#FFFFFF] text-[#0D0D0D] border-[#0D0D0D]/15"
          : "bg-primary text-light border-border"
    }`}>
      {/* Subtle top glow */}
      <div className={`absolute top-0 left-0 right-0 h-32 opacity-5 blur-[80px] pointer-events-none ${isAdmin ? "bg-[#D91035]" : isRecruiter ? "hidden" : "bg-accent"}`}></div>

      <div className={`flex h-36 items-center justify-center border-b px-4 py-4 relative z-10 ${isRecruiter ? "border-[#0D0D0D]/10" : "border-border"}`}>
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
          ) : isRecruiter ? (
            <>
              <div className="flex h-[104px] w-full max-w-[208px] shrink-0 items-center justify-center px-2">
                <Image
                  src="/admin/talentonus-logo.png"
                  alt="Talentonus Logo"
                  width={1024}
                  height={576}
                  className="h-full w-auto max-w-full object-contain"
                  priority
                />
              </div>
              <span className="mt-2 text-[10px] font-medium text-[#D91035] uppercase tracking-[0.2em]">
                Recruiter Portal
              </span>
            </>
          ) : (
            <>
              <Image
                src="/logo.png"
                alt="Talentonus Logo"
                width={288}
                height={144}
                className="object-contain w-full max-w-[216px] h-auto brightness-0 invert opacity-90 drop-shadow-[0_0_15px_rgba(255,255,255,0.1)]"
                priority
              />
              <span className="text-[10px] font-medium text-accent -mt-5 uppercase tracking-[0.2em] shadow-accent">
                {role === "RECRUITER" ? "Recruiter Portal" : (role === "ASSOCIATE_PARTNER" ? "Associate Partner" : "ATS Admin")}
              </span>
            </>
          )}
        </div>
      </div>

      <nav className="flex-1 space-y-2 px-4 py-6 overflow-y-auto relative z-10 custom-scrollbar pb-24">
        {navigation.map((item) => {
          const isActive = pathname === item.href || (item.href !== "/" && item.href !== "/recruiter" && pathname?.startsWith(item.href))
          const linkStateClass = isAdmin
            ? isActive
              ? "bg-[#D91035] text-[#F5F5F5] shadow-sm scale-[1.02]"
              : "text-[#F5F5F5] hover:bg-primary-lighter hover:text-[#F5F5F5]"
            : isRecruiter
              ? isActive
                ? "bg-[#D91035] text-[#FFFFFF] shadow-sm scale-[1.02]"
                : "text-[#0D0D0D] hover:bg-[#F5F5F5] hover:text-[#0D0D0D]"
              : isActive
                ? "bg-accent text-primary shadow-[0_0_15px_rgba(170,255,0,0.3)] scale-[1.02]"
                : "text-muted hover:bg-primary-lighter hover:text-light"
          const iconStateClass = isAdmin
            ? isActive
              ? "text-[#F5F5F5]"
              : "text-[#F5F5F5] group-hover:text-[#D91035]"
            : isRecruiter
              ? isActive
                ? "text-[#FFFFFF]"
                : "text-[#676767] group-hover:text-[#D91035]"
              : isActive
                ? "text-primary"
                : "text-muted group-hover:text-light"

          return (
            <Link
              key={item.name}
              href={item.href}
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

        {["RECRUITER", "ASSOCIATE_PARTNER"].includes(role) && (
          <div className="pt-2">
            <div className="group relative">
              <button
                className={`w-full flex items-center rounded-xl px-3 py-3 text-sm font-medium transition-all duration-200 ${
                  isRecruiter
                    ? "text-[#0D0D0D] hover:bg-[#F5F5F5] hover:text-[#0D0D0D]"
                    : "text-muted hover:bg-primary-lighter hover:text-light"
                }`}
              >
                <Headset className={`mr-3 h-5 w-5 flex-shrink-0 transition-colors ${
                  isRecruiter
                    ? "text-[#676767] group-hover:text-[#D91035]"
                    : "text-muted group-hover:text-light"
                }`} />
                Support
              </button>

              {/* Dropdown - absolute positioned above the button (compact popover) */}
              <div className={`absolute bottom-full left-0 mb-2 w-full rounded-xl border shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 overflow-hidden ${
                isRecruiter
                  ? "bg-[#FFFFFF] border-[#0D0D0D]/15"
                  : "bg-primary-lighter border-border"
              }`}>
                <a
                  href={WHATSAPP_SUPPORT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex items-center gap-3 px-4 py-3 text-sm font-medium transition-colors border-b ${
                    isRecruiter
                      ? "text-[#0D0D0D] hover:bg-[#F5F5F5] hover:text-[#D91035] border-[#0D0D0D]/10"
                      : "text-muted hover:bg-primary hover:text-light border-border"
                  }`}
                >
                  <MessageCircle className="h-4 w-4" />
                  Chat on WhatsApp
                </a>
                <button
                  onClick={onSupportClick}
                  className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-medium transition-colors text-left ${
                    isRecruiter
                      ? "text-[#0D0D0D] hover:bg-[#F5F5F5] hover:text-[#D91035]"
                      : "text-muted hover:bg-primary hover:text-light"
                  }`}
                >
                  <Ticket className="h-4 w-4" />
                  Raise a Ticket
                </button>
              </div>
            </div>
          </div>
        )}
      </nav>

      <div className={`border-t p-4 relative z-10 ${
        isAdmin
          ? "bg-[#0D0D0D] border-border"
          : isRecruiter
            ? "bg-[#FFFFFF] border-[#0D0D0D]/10"
            : "bg-primary border-border"
      }`}>
        <button
          onClick={() => signOut({ callbackUrl: ["RECRUITER", "ASSOCIATE_PARTNER"].includes(role) ? '/recruiter-login' : '/login' })}
          className={`group flex w-full items-center rounded-xl px-3 py-3 text-sm font-medium transition-all duration-200 ${
            isAdmin
              ? "text-[#F5F5F5] hover:bg-primary-lighter hover:text-[#F5F5F5]"
              : isRecruiter
                ? "text-[#676767] hover:bg-[#F5F5F5] hover:text-[#0D0D0D]"
                : "text-muted hover:bg-primary-lighter hover:text-light"
          }`}
        >
          <LogOut
            className={`mr-3 h-5 w-5 flex-shrink-0 transition-colors ${
              isAdmin
                ? "text-[#F5F5F5] group-hover:text-[#D91035]"
                : isRecruiter
                  ? "text-[#676767] group-hover:text-[#D91035]"
                  : "text-muted group-hover:text-light"
            }`}
          />
          Logout
        </button>
      </div>
    </div>
  )
}
