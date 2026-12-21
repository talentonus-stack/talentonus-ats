import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { SAFE_USER_SUMMARY_SELECT } from "@/lib/userSelects"
import { authOptions } from "@/lib/auth"
import { Wallet } from "lucide-react"
import RecruiterPaymentsClient from "./RecruiterPaymentsClient"
import PageHeader from "@/components/PageHeader"

export const dynamic = "force-dynamic"

export default async function RecruiterPaymentsPage() {
  const session = await getServerSession(authOptions)
  const sessionUser = session?.user as { id?: string; role?: string } | undefined
  if (!session || !sessionUser?.role || !["ADMIN", "ASSOCIATE_PARTNER"].includes(sessionUser.role)) {
    redirect("/login")
  }

  const isAdmin = sessionUser.role === "ADMIN"
  const useBrandTheme = isAdmin || sessionUser.role === "ASSOCIATE_PARTNER"
  const currentUserId = sessionUser.id || ""

  // Fetch only placements that have a recruiter attached
  let placements = await prisma.placement.findMany({
    where: { recruiterId: { not: null } },
    include: {
      candidate: true,
      company: true,
      job: true,
      recruiter: { select: SAFE_USER_SUMMARY_SELECT },
      application: true,
      ...(isAdmin ? { operationsPayout: { select: { id: true, status: true, amount: true, associatePartnerId: true } } } : {}),
    },
    orderBy: { createdAt: "desc" }
  })

  // Security: Strip internal Talentonus margins if the user is an Associate Partner
  if (!isAdmin) {
    placements = placements.map(p => ({
      ...p,
      talentonusShare: 0,
      placementValue: 0
    }))
  }

  // Operations Share Payouts: Admin sees all; Associate Partner sees strictly their own allocated earnings
  const operationsPayouts = await prisma.operationsPayout.findMany({
    where: isAdmin ? {} : { associatePartnerId: currentUserId },
    include: {
      associatePartner: { select: SAFE_USER_SUMMARY_SELECT },
      placement: {
        include: {
          application: true
        }
      }
    },
    orderBy: { createdAt: "desc" }
  })

  // Admin-only data: unallocated placements, eligible recruiters/partners, and allocation audit trail
  let unallocatedPlacements: any[] = []
  let eligibleRecruiters: { id: string; name: string | null; email: string; role: string; commissionPercentage: number | null }[] = []
  let associatePartners: { id: string; name: string | null; email: string }[] = []
  let auditLogs: any[] = []

  if (isAdmin) {
    const [unallocated, recruiters, partners] = await Promise.all([
      prisma.placement.findMany({
        where: { operationsPayout: null },
        include: {
          candidate: true,
          company: true,
          job: true,
          recruiter: { select: SAFE_USER_SUMMARY_SELECT },
          application: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.user.findMany({
        where: { role: { in: ["RECRUITER", "ASSOCIATE_PARTNER"] }, status: "ACTIVE" },
        select: { id: true, name: true, email: true, role: true, commissionPercentage: true },
        orderBy: { name: "asc" },
      }),
      prisma.user.findMany({
        where: { role: "ASSOCIATE_PARTNER", status: "ACTIVE" },
        select: SAFE_USER_SUMMARY_SELECT,
        orderBy: { name: "asc" },
      }),
    ])
    unallocatedPlacements = unallocated
    eligibleRecruiters = recruiters
    associatePartners = partners

    try {
      auditLogs = await prisma.payoutAllocationAudit.findMany({
        include: {
          placement: {
            include: {
              candidate: true,
              company: true,
              job: true,
            },
          },
          changedBy: { select: SAFE_USER_SUMMARY_SELECT },
          previousRecruiter: { select: SAFE_USER_SUMMARY_SELECT },
          newRecruiter: { select: SAFE_USER_SUMMARY_SELECT },
          previousAssociatePartner: { select: SAFE_USER_SUMMARY_SELECT },
          newAssociatePartner: { select: SAFE_USER_SUMMARY_SELECT },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      })
    } catch {
      auditLogs = []
    }
  }

  return (
    <div className="animate-fade-in max-w-7xl mx-auto">
      <PageHeader
        title="Payout Management"
        description="Manage commission payouts to recruiters and operations partners."
        icon={Wallet}
      />

      <RecruiterPaymentsClient
        placements={placements}
        operationsPayouts={operationsPayouts}
        unallocatedPlacements={unallocatedPlacements}
        eligibleRecruiters={eligibleRecruiters}
        associatePartners={associatePartners}
        auditLogs={auditLogs}
        isAdmin={isAdmin}
        useBrandTheme={useBrandTheme}
      />
    </div>
  )
}
