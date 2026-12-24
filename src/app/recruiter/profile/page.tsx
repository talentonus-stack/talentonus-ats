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

  const [recruiter, applicationStatusGroups] = await Promise.all([
    prisma.user.findUnique({
      where: { id: recruiterId },
      select: {
        ...SAFE_USER_PROFILE_SELECT,
        placements: {
          select: {
            id: true,
            recruiterShare: true,
            recruiterPaymentStatus: true,
            createdAt: true,
            candidate: {
              select: {
                firstName: true,
                lastName: true,
              },
            },
            company: {
              select: {
                name: true,
                isConfidential: true,
              },
            },
            job: {
              select: {
                title: true,
              },
            },
            application: {
              select: {
                status: true,
              },
            },
          },
        },
        bankDetails: {
          select: {
            accountName: true,
            accountNumber: true,
            bankName: true,
            ifscCode: true,
            cancelledChequeUrl: true,
          },
        },
      },
    }),
    prisma.application.groupBy({
      by: ["status"],
      where: {
        candidate: {
          recruiterId: recruiterId,
        },
      },
      _count: { _all: true },
    }),
  ])

  if (!recruiter) {
    redirect("/recruiter-login")
  }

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
    const count = group._count._all
    totalSubmitted += count
    if (interviewedStatuses.has(group.status)) interviewed += count
    if (group.status === "SELECTED" || group.status === "JOINED") selected += count
    if (group.status === "JOINED") joined += count
  }

  const selectionRatio = totalSubmitted > 0 ? Math.round((selected / totalSubmitted) * 100) : 0
  const joiningRatio = selected > 0 ? Math.round((joined / selected) * 100) : 0

  // Placement Earnings Data (Dynamically calculated from Placements table using new logic)
  const placements = recruiter.placements || []
  const totalPlacements = placements.length

  let revenueGenerated = 0;
  let commissionEarned = 0;
  let commissionReceived = 0;
  let totalLifetimeEarned = 0;

  placements.forEach(p => {
    const share = p.recruiterShare;

    // REVENUE GENERATED: Selected candidates only (not yet joined)
    if (p.application?.status === 'SELECTED') {
      revenueGenerated += share;
    }

    // COMMISSION EARNED: Joined candidates not yet paid
    if (p.application?.status === 'JOINED' && p.recruiterPaymentStatus === 'PENDING') {
      commissionEarned += share;
    }

    // COMMISSION RECEIVED: Joined candidates already paid
    if (p.application?.status === 'JOINED' && p.recruiterPaymentStatus === 'PAID') {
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
      candidateName: `${p.candidate?.firstName} ${p.candidate?.lastName || ''}`,
      company: p.company?.isConfidential ? "Confidential Client" : (p.company?.name || "Unknown Company"),
      position: p.job?.title || 'Unknown Position',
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
