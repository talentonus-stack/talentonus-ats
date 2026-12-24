import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { SAFE_USER_PROFILE_SELECT } from "@/lib/userSelects"
import { authOptions } from "@/lib/auth"
import { timeAgo } from "@/lib/dateUtils"
import ProfileClientView from "./ProfileClientView"

export default async function RecruiterProfilePage() {
  const session = await getServerSession(authOptions)
  if (!session || !["RECRUITER", "ASSOCIATE_PARTNER"].includes((session.user as any).role)) {
    redirect("/recruiter-login")
  }

  const recruiterId = (session.user as any).id

  const [recruiterRow, bankDetails, placements, applicationStatusGroups] = await Promise.all([
    prisma.user.findUnique({
      where: { id: recruiterId },
      select: SAFE_USER_PROFILE_SELECT,
    }),
    prisma.bankDetails.findUnique({
      where: { userId: recruiterId },
      select: {
        accountName: true,
        accountNumber: true,
        bankName: true,
        ifscCode: true,
        cancelledChequeUrl: true,
      },
    }),
    prisma.$queryRaw<
      {
        id: string
        recruiterShare: number
        recruiterPaymentStatus: string
        createdAt: Date
        candidateFirstName: string
        candidateLastName: string | null
        companyName: string | null
        companyIsConfidential: boolean | null
        jobTitle: string | null
        applicationStatus: string | null
      }[]
    >`
      SELECT
        p."id",
        p."recruiterShare",
        p."recruiterPaymentStatus",
        p."createdAt",
        c."firstName" AS "candidateFirstName",
        c."lastName" AS "candidateLastName",
        comp."name" AS "companyName",
        comp."isConfidential" AS "companyIsConfidential",
        j."title" AS "jobTitle",
        a."status"::text AS "applicationStatus"
      FROM "Placement" p
      INNER JOIN "Candidate" c ON c."id" = p."candidateId"
      LEFT JOIN "Company" comp ON comp."id" = p."companyId"
      LEFT JOIN "Job" j ON j."id" = p."jobId"
      LEFT JOIN "Application" a ON a."id" = p."applicationId"
      WHERE p."recruiterId" = ${recruiterId}
    `,
    prisma.$queryRaw<{ status: string; count: bigint | number }[]>`
      SELECT a."status"::text AS "status", COUNT(*) AS "count"
      FROM "Application" a
      INNER JOIN "Candidate" c ON c."id" = a."candidateId"
      WHERE c."recruiterId" = ${recruiterId}
      GROUP BY a."status"
    `,
  ])

  if (!recruiterRow) {
    redirect("/recruiter-login")
  }

  const recruiter = { ...recruiterRow, bankDetails }

  // Placement Statistics
  const interviewedStatuses = new Set([
    "L1_SCHEDULED",
    "L2_SCHEDULED",
    "FINAL_ROUND_SCHEDULED",
    "L1_CLEARED",
    "L2_CLEARED",
    "SELECTED",
    "JOINED",
  ])
  let totalSubmitted = 0
  let interviewed = 0
  let selected = 0
  let joined = 0

  for (const group of applicationStatusGroups) {
    const count = Number(group.count)
    totalSubmitted += count
    if (interviewedStatuses.has(group.status)) interviewed += count
    if (group.status === "SELECTED" || group.status === "JOINED") selected += count
    if (group.status === "JOINED") joined += count
  }

  const selectionRatio = totalSubmitted > 0 ? Math.round((selected / totalSubmitted) * 100) : 0
  const joiningRatio = selected > 0 ? Math.round((joined / selected) * 100) : 0

  // Placement Earnings Data (Dynamically calculated from Placements table using new logic)
  const totalPlacements = placements.length

  let revenueGenerated = 0;
  let commissionEarned = 0;
  let commissionReceived = 0;
  let totalLifetimeEarned = 0;

  placements.forEach(p => {
    const share = p.recruiterShare;

    // REVENUE GENERATED: Selected candidates only (not yet joined)
    if (p.applicationStatus === 'SELECTED') {
      revenueGenerated += share;
    }

    // COMMISSION EARNED: Joined candidates not yet paid
    if (p.applicationStatus === 'JOINED' && p.recruiterPaymentStatus === 'PENDING') {
      commissionEarned += share;
    }

    // COMMISSION RECEIVED: Joined candidates already paid
    if (p.applicationStatus === 'JOINED' && p.recruiterPaymentStatus === 'PAID') {
      commissionReceived += share;
    }

    // TOTAL LIFETIME EARNED: All recruiter payments ever released
    if (p.recruiterPaymentStatus === 'PAID') {
      totalLifetimeEarned += share;
    }
  })

  // Placement Commission History
  const commissionHistory = placements.map(p => {
    return {
      id: p.id,
      candidateName: `${p.candidateFirstName} ${p.candidateLastName || ''}`,
      company: p.companyIsConfidential ? "Confidential Client" : (p.companyName || "Unknown Company"),
      position: p.jobTitle || 'Unknown Position',
      placementDate: new Date(p.createdAt).toLocaleDateString(),
      amount: p.recruiterShare,
      status: p.recruiterPaymentStatus === 'PAID' ? 'PAID' : 'PENDING'
    }
  })

  const stats = {
    totalSubmitted,
    interviewed,
    selected,
    joined,
    selectionRatio,
    joiningRatio,
    totalPlacements,
    revenueGenerated,
    commissionEarned,
    commissionReceived,
    totalLifetimeEarned,
    commissionHistory
  }

  return (
    <ProfileClientView recruiter={recruiter} stats={stats} isRecruiter={(session.user as { role?: string }).role === "RECRUITER"} />
  )
}
