import { Suspense } from "react"
import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { authOptions } from "@/lib/auth"
import { Wallet } from "lucide-react"
import RecruiterPaymentsClient from "./RecruiterPaymentsClient"
import PageHeader from "@/components/PageHeader"
import { logSectionPerf, measureDb, startPerfTimer } from "@/lib/perf"

export const dynamic = "force-dynamic"

function RecruiterPaymentsSkeleton() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true">
      <div className="flex gap-3">
        <div className="h-9 w-36 rounded-lg bg-[#0D0D0D]/10" />
        <div className="h-9 w-48 rounded-lg bg-[#0D0D0D]/5" />
      </div>
      <div className="rounded-2xl border border-border bg-primary-lighter shadow-lg p-6 space-y-4">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className="h-12 w-full rounded-lg bg-[#F5F5F5]" />
        ))}
      </div>
    </div>
  )
}

async function RecruiterPaymentsSection({
  isAdmin,
  useBrandTheme,
}: {
  isAdmin: boolean
  useBrandTheme: boolean
}) {
  const startedAt = startPerfTimer()

  // Fetch only initial Recruiter Payouts tab data (secondary tabs load lazily when opened)
  const {
    data: [rawPlacementRows, eligibleRecruiters],
    dbMs,
    coldPool,
  } = await measureDb(() =>
    Promise.all([
      prisma.$queryRaw<
        {
          id: string
          recruiterId: string
          placementValue: number
          recruiterShare: number
          talentonusShare: number
          recruiterCommissionPercentage: number
          recruiterPaymentStatus: string
          recruiterPaidDate: Date | null
          candidateFirstName: string
          candidateLastName: string | null
          companyName: string
          recruiterName: string | null
          recruiterEmail: string | null
          applicationStatus: string
          opsId: string | null
          opsStatus: string | null
          opsAmount: number | null
          opsPartnerId: string | null
        }[]
      >`
        SELECT
          p."id",
          p."recruiterId",
          p."placementValue",
          p."recruiterShare",
          p."talentonusShare",
          p."recruiterCommissionPercentage",
          p."recruiterPaymentStatus",
          p."recruiterPaidDate",
          c."firstName" AS "candidateFirstName",
          c."lastName" AS "candidateLastName",
          comp."name" AS "companyName",
          r."name" AS "recruiterName",
          r."email" AS "recruiterEmail",
          app."status"::text AS "applicationStatus",
          op."id" AS "opsId",
          op."status"::text AS "opsStatus",
          op."amount" AS "opsAmount",
          op."associatePartnerId" AS "opsPartnerId"
        FROM "Placement" p
        INNER JOIN "Candidate" c ON c."id" = p."candidateId"
        INNER JOIN "Company" comp ON comp."id" = p."companyId"
        INNER JOIN "Application" app ON app."id" = p."applicationId"
        LEFT JOIN "User" r ON r."id" = p."recruiterId"
        LEFT JOIN "OperationsPayout" op ON op."placementId" = p."id"
        WHERE p."recruiterId" IS NOT NULL
        ORDER BY p."createdAt" DESC
      `,
      isAdmin
        ? prisma.user.findMany({
            where: { role: { in: ["RECRUITER", "ASSOCIATE_PARTNER"] }, status: "ACTIVE" },
            select: { id: true, name: true, email: true, role: true, commissionPercentage: true },
            orderBy: { name: "asc" },
          })
        : Promise.resolve([]),
    ])
  )

  const associatePartners = isAdmin
    ? eligibleRecruiters
        .filter((u) => u.role === "ASSOCIATE_PARTNER")
        .map((u) => ({ id: u.id, name: u.name, email: u.email }))
    : []

  // Security: Strip internal Talentonus margins if the user is an Associate Partner
  const placements = rawPlacementRows.map((row) => ({
    id: row.id,
    recruiterId: row.recruiterId,
    placementValue: isAdmin ? row.placementValue : 0,
    recruiterShare: row.recruiterShare,
    talentonusShare: isAdmin ? row.talentonusShare : 0,
    recruiterCommissionPercentage: row.recruiterCommissionPercentage,
    recruiterPaymentStatus: row.recruiterPaymentStatus,
    recruiterPaidDate: row.recruiterPaidDate ? new Date(row.recruiterPaidDate) : null,
    candidate: {
      firstName: row.candidateFirstName,
      lastName: row.candidateLastName,
    },
    company: {
      name: row.companyName,
    },
    recruiter: row.recruiterId
      ? {
          id: row.recruiterId,
          name: row.recruiterName,
          email: row.recruiterEmail || "",
        }
      : null,
    application: { status: row.applicationStatus },
    ...(isAdmin && row.opsId
      ? {
          operationsPayout: {
            id: row.opsId,
            status: row.opsStatus,
            amount: row.opsAmount ?? 0,
            associatePartnerId: row.opsPartnerId,
          },
        }
      : {}),
  }))

  logSectionPerf({
    route: "/recruiter-payments",
    section: "RecruiterPayoutsTab",
    startedAt,
    coldPool,
    dbMs,
    queries: isAdmin ? 2 : 1,
  })

  return (
    <RecruiterPaymentsClient
      placements={placements}
      eligibleRecruiters={eligibleRecruiters}
      associatePartners={associatePartners}
      isAdmin={isAdmin}
      useBrandTheme={useBrandTheme}
    />
  )
}

export default async function RecruiterPaymentsPage() {
  const session = await getServerSession(authOptions)
  const sessionUser = session?.user as { id?: string; role?: string } | undefined
  if (!session || !sessionUser?.role || !["ADMIN", "ASSOCIATE_PARTNER"].includes(sessionUser.role)) {
    redirect("/login")
  }

  const isAdmin = sessionUser.role === "ADMIN"
  const useBrandTheme = isAdmin || sessionUser.role === "ASSOCIATE_PARTNER"

  return (
    <div className="animate-fade-in max-w-7xl mx-auto">
      <PageHeader
        title="Payout Management"
        description="Manage commission payouts to recruiters and operations partners."
        icon={Wallet}
      />

      <Suspense fallback={<RecruiterPaymentsSkeleton />}>
        <RecruiterPaymentsSection isAdmin={isAdmin} useBrandTheme={useBrandTheme} />
      </Suspense>
    </div>
  )
}
