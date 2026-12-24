import { Suspense } from "react"
import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import { authOptions } from "@/lib/auth"
import PageHeader from "@/components/PageHeader"
import { LayoutDashboard } from "lucide-react"
import {
  DashboardMiddleSkeleton,
  DashboardPerformanceAndActivitySection,
  DashboardRecentCandidatesSection,
  DashboardRecentCandidatesSkeleton,
  DashboardStatsAndFunnelSection,
  DashboardStatsAndFunnelSkeleton,
} from "./_components/DashboardSections"

export const dynamic = "force-dynamic"

export default async function DashboardPage() {
  const session = await getServerSession(authOptions)
  if (!session) {
    redirect("/login")
  }
  const role = (session.user as { role?: string }).role
  if (role === "RECRUITER") {
    redirect("/recruiter")
  }

  const isAdmin = role === "ADMIN"
  const firstName = session.user?.name?.split(" ")[0] || "User"

  const dashboardBody = (
    <>
      <Suspense fallback={<DashboardStatsAndFunnelSkeleton />}>
        <DashboardStatsAndFunnelSection isAdmin={isAdmin} />
      </Suspense>

      <Suspense fallback={<DashboardMiddleSkeleton />}>
        <DashboardPerformanceAndActivitySection isAdmin={isAdmin} />
      </Suspense>

      <Suspense fallback={<DashboardRecentCandidatesSkeleton />}>
        <DashboardRecentCandidatesSection />
      </Suspense>
    </>
  )

  if (isAdmin) {
    return (
      <div className="-m-8 min-h-[calc(100%+4rem)] bg-[#F5F5F5] p-8 text-[#0D0D0D]">
        <div className="animate-fade-in max-w-7xl mx-auto space-y-8 pb-10">
          <div className="sm:flex sm:items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-[#0D0D0D] flex items-center gap-3">
                <LayoutDashboard className="w-8 h-8 text-[#D91035]" />
                Welcome back, {firstName}
              </h1>
              <p className="mt-2 text-sm text-[#676767]">
                Complete overview of the recruitment pipeline and team performance.
              </p>
            </div>
          </div>

          {dashboardBody}
        </div>
      </div>
    )
  }

  return (
    <div className="animate-fade-in max-w-7xl mx-auto space-y-8 pb-10">
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description="Complete overview of the recruitment pipeline and team performance."
        icon={LayoutDashboard}
      />

      {dashboardBody}
    </div>
  )
}
