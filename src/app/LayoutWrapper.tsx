"use client"

import { useState } from "react"
import Sidebar from "@/components/Sidebar"
import { usePathname } from "next/navigation"
import { useSession } from "next-auth/react"
import NextTopLoader from "nextjs-toploader"
import RecruiterNotifications from "@/components/RecruiterNotifications"
import SupportWidget from "@/components/SupportWidget"

export default function LayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { data: session } = useSession()
  const [showSupport, setShowSupport] = useState(false)
  const isAuthPage = pathname === "/login" || pathname === "/recruiter-login"

  const role = (session?.user as any)?.role
  const isAdmin = role === "ADMIN"
  const isRecruiter = role === "RECRUITER"
  const isAssociatePartner = role === "ASSOCIATE_PARTNER"
  const useBrandTheme = isAdmin || isRecruiter || isAssociatePartner
  const loaderColor = useBrandTheme ? "#D91035" : "#AAFF00"

  if (isAuthPage) {
    const authLoaderColor = (pathname === "/login" || pathname === "/recruiter-login") ? "#D91035" : "#AAFF00"
    return (
      <>
        <NextTopLoader color={authLoaderColor} showSpinner={true} shadow={`0 0 10px ${authLoaderColor},0 0 5px ${authLoaderColor}`} />
        <main className="flex-1 overflow-y-auto">{children}</main>
      </>
    )
  }

  return (
    <>
      <NextTopLoader color={loaderColor} showSpinner={true} shadow={`0 0 10px ${loaderColor},0 0 5px ${loaderColor}`} />
      <Sidebar onSupportClick={() => setShowSupport(true)} />
      <main
        data-portal={isAdmin ? "admin" : isRecruiter ? "recruiter" : isAssociatePartner ? "associate-partner" : undefined}
        className={`flex-1 overflow-y-auto p-8 relative ${useBrandTheme ? "bg-[#F5F5F5] text-[#0D0D0D]" : ""}`}
      >
        {/* Recruiter Notifications Injection */}
        {["ADMIN", "RECRUITER", "ASSOCIATE_PARTNER"].includes(role) && (
          <div className="absolute top-8 right-8 z-50">
            <RecruiterNotifications isAdmin={isAdmin} isRecruiter={isRecruiter} isAssociatePartner={isAssociatePartner} />
          </div>
        )}
        {children}
      </main>

      {/* Support Widget Injection */}
      {["RECRUITER", "ASSOCIATE_PARTNER"].includes(role) && showSupport && (
        <SupportWidget onClose={() => setShowSupport(false)} recruiterName={session?.user?.name} isRecruiter={isRecruiter} isAssociatePartner={isAssociatePartner} />
      )}
    </>
  )
}
