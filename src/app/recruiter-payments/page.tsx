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

  // Fetch all required payout data concurrently with narrow field projections
  const [
    rawPlacements,
    operationsPayouts,
    unallocatedPlacements,
    eligibleRecruiters,
    associatePartners,
    auditLogs,
  ] = await Promise.all([
    prisma.placement.findMany({
      where: { recruiterId: { not: null } },
      select: {
        id: true,
        recruiterId: true,
        placementValue: true,
        recruiterShare: true,
        talentonusShare: true,
        recruiterCommissionPercentage: true,
        recruiterPaymentStatus: true,
        recruiterPaidDate: true,
        candidate: { select: { firstName: true, lastName: true } },
        company: { select: { name: true } },
        recruiter: { select: SAFE_USER_SUMMARY_SELECT },
        application: { select: { status: true } },
        ...(isAdmin
          ? {
              operationsPayout: {
                select: {
                  id: true,
                  status: true,
                  amount: true,
                  associatePartnerId: true,
                },
              },
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
    }),
    // Operations Share Payouts: Admin sees all; Associate Partner sees strictly their own allocated earnings
    prisma.operationsPayout.findMany({
      where: isAdmin ? {} : { associatePartnerId: currentUserId },
      select: {
        id: true,
        placementId: true,
        associatePartnerId: true,
        candidateName: true,
        companyName: true,
        amount: true,
        status: true,
        paidDate: true,
        associatePartner: { select: SAFE_USER_SUMMARY_SELECT },
        placement: {
          select: {
            application: {
              select: { status: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    isAdmin
      ? prisma.placement.findMany({
          where: { operationsPayout: null },
          select: {
            id: true,
            talentonusShare: true,
            candidate: { select: { firstName: true, lastName: true } },
            company: { select: { name: true } },
          },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
    isAdmin
      ? prisma.user.findMany({
          where: { role: { in: ["RECRUITER", "ASSOCIATE_PARTNER"] }, status: "ACTIVE" },
          select: { id: true, name: true, email: true, role: true, commissionPercentage: true },
          orderBy: { name: "asc" },
        })
      : Promise.resolve([]),
    isAdmin
      ? prisma.user.findMany({
          where: { role: "ASSOCIATE_PARTNER", status: "ACTIVE" },
          select: SAFE_USER_SUMMARY_SELECT,
          orderBy: { name: "asc" },
        })
      : Promise.resolve([]),
    isAdmin
      ? prisma.payoutAllocationAudit
          .findMany({
            select: {
              id: true,
              placementId: true,
              createdAt: true,
              actionType: true,
              previousRecruiterShare: true,
              newRecruiterShare: true,
              previousOperationsShare: true,
              newOperationsShare: true,
              placement: {
                select: {
                  candidate: { select: { firstName: true, lastName: true } },
                  company: { select: { name: true } },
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
          .catch(() => [])
      : Promise.resolve([]),
  ])

  // Security: Strip internal Talentonus margins if the user is an Associate Partner
  const placements = !isAdmin
    ? rawPlacements.map((p) => ({
        ...p,
        talentonusShare: 0,
        placementValue: 0,
      }))
    : rawPlacements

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
