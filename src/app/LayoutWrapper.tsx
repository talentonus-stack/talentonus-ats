"use client"

import { useState } from "react"
import Sidebar from "@/components/Sidebar"
import { usePathname } from "next/navigation"
import { useSession } from "next-auth/react"
import NextTopLoader from "nextjs-toploader"
import RecruiterNotifications from "@/components/RecruiterNotifications"
import SupportWidget from "@/components/SupportWidget"

export default function LayoutWrapper({
  children,
  initialRole,
}: {
  children: React.ReactNode
  initialRole?: string
}) {
  const pathname = usePathname()
  const { data: session } = useSession()
  const [showSupport, setShowSupport] = useState(false)
  const isAuthPage = pathname === "/login" || pathname === "/recruiter-login"
  const isRecruiterRoute = pathname === "/recruiter" || pathname?.startsWith("/recruiter/")

  const liveRole = (session?.user as { role?: string } | undefined)?.role
  const role = liveRole ?? (isRecruiterRoute && initialRole === "RECRUITER" ? "RECRUITER" : undefined)
  const isAdmin = role === "ADMIN"
  const isRecruiter = role === "RECRUITER"
  const isAssociatePartner = role === "ASSOCIATE_PARTNER"
  const useBrandTheme = isAdmin || isRecruiter || isAssociatePartner
  const loaderColor = "#D91035"

  if (isAuthPage) {
    return (
      <>
        <NextTopLoader color={loaderColor} showSpinner={true} shadow={`0 0 10px ${loaderColor},0 0 5px ${loaderColor}`} />
        <main className="flex-1 overflow-y-auto bg-[#F5F5F5] text-[#0D0D0D]">{children}</main>
      </>
    )
  }

  return (
    <>
      <NextTopLoader color={loaderColor} showSpinner={true} shadow={`0 0 10px ${loaderColor},0 0 5px ${loaderColor}`} />
      {useBrandTheme && <Sidebar onSupportClick={() => setShowSupport(true)} initialRole={role} />}
      <main
        data-portal={isAdmin ? "admin" : isRecruiter ? "recruiter" : isAssociatePartner ? "associate-partner" : undefined}
        className="flex-1 overflow-y-auto p-8 relative bg-[#F5F5F5] text-[#0D0D0D]"
      >
        {/* Recruiter Notifications Injection */}
        {useBrandTheme && (
          <div className="absolute top-8 right-8 z-50">
            <RecruiterNotifications isAdmin={isAdmin} isRecruiter={isRecruiter} isAssociatePartner={isAssociatePartner} />
          </div>
        )}
        {children}
      </main>

      {/* Support Widget Injection */}
      {role && ["RECRUITER", "ASSOCIATE_PARTNER"].includes(role) && showSupport && (
        <SupportWidget onClose={() => setShowSupport(false)} recruiterName={session?.user?.name} isRecruiter={isRecruiter} isAssociatePartner={isAssociatePartner} />
      )}
    </>
  )
}
