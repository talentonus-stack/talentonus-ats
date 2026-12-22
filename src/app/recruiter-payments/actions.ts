"use server"

import prisma from "@/lib/prisma"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import { revalidatePath } from "next/cache"
import {
  calculateOperationsShare,
  calculateSharesFromPlacementValue,
  canManagePayoutAllocations,
  canReassignOperationsPayout,
  canReassignRecruiterPayout,
  normalizeOptionalId,
} from "@/lib/payoutCalculations"

function revalidatePayoutPaths() {
  revalidatePath("/recruiter-payments")
  revalidatePath("/placements")
  revalidatePath("/recruiter")
  revalidatePath("/recruiter/profile")
  revalidatePath("/recruiter/earnings")
}

export async function markRecruiterPaid(placementId: string) {
  const session = await getServerSession(authOptions)
  const role = (session?.user as { role?: string } | undefined)?.role
  if (!session || !canManagePayoutAllocations(role)) {
    throw new Error("Unauthorized")
  }

  const placement = await prisma.placement.findUnique({
    where: { id: placementId },
    include: { company: true, candidate: true, application: true }
  })

  if (!placement) {
    throw new Error("Placement not found")
  }

  if (placement.recruiterPaymentStatus === "PAID") {
    throw new Error("Recruiter payout is already marked as Paid.")
  }

  if (placement.application?.status === "SELECTED") {
    throw new Error("Cannot pay recruiter share while application is still in SELECTED status.")
  }

  await prisma.placement.update({
    where: { id: placementId },
    data: {
      recruiterPaymentStatus: "PAID",
      recruiterPaidDate: new Date()
    }
  })

  // --- NOTIFICATION CREATION ---
  if (placement.recruiterId) {
    const candidateName = `${placement.candidate?.firstName} ${placement.candidate?.lastName || ''}`.trim()
    const message = `Payment status for Candidate ${candidateName} has been updated to Paid.`

    try {
      await prisma.notification.create({
        data: {
          userId: placement.recruiterId,
          message,
          type: "SUCCESS",
        }
      })
    } catch (notifError) {
      console.error("Failed to create notification:", notifError)
    }
  }
  // -----------------------------

  revalidatePayoutPaths()

  return { success: true }
}

export async function markOperationsSharePaid(operationsPayoutId: string) {
  const session = await getServerSession(authOptions)
  const role = (session?.user as { role?: string } | undefined)?.role
  if (!session || !canManagePayoutAllocations(role)) {
    throw new Error("Unauthorized")
  }

  const op = await prisma.operationsPayout.findUnique({
    where: { id: operationsPayoutId },
    include: { placement: { include: { application: true } } }
  })

  if (!op) {
    throw new Error("Operations Payout not found")
  }

  if (op.status === "PAID") {
    throw new Error("Operations Share Payout is already marked as Paid.")
  }

  if (op.placement && op.placement.application?.status === 'SELECTED') {
    throw new Error("Cannot pay operations share while application is still in SELECTED status.")
  }

  await prisma.operationsPayout.update({
    where: { id: operationsPayoutId },
    data: {
      status: "PAID",
      paidDate: new Date()
    }
  })

  // --- NOTIFICATION CREATION ---
  const message = `Operations Share payout for ${op.candidateName} has been updated to Paid.`
  try {
    await prisma.notification.create({
      data: {
        userId: op.associatePartnerId,
        message,
        type: "SUCCESS",
      }
    })
  } catch (notifError) {
    console.error("Failed to create notification:", notifError)
  }
  // -----------------------------

  revalidatePayoutPaths()

  return { success: true }
}

export async function reassignPlacementRecruiter(placementId: string, newRecruiterId: string) {
  const session = await getServerSession(authOptions)
  const adminUser = session?.user as { id?: string; role?: string } | undefined
  if (!session || !canManagePayoutAllocations(adminUser?.role) || !adminUser?.id) {
    throw new Error("Unauthorized")
  }

  const cleanPlacementId = normalizeOptionalId(placementId)
  const cleanRecruiterId = normalizeOptionalId(newRecruiterId)
  if (!cleanPlacementId || !cleanRecruiterId) {
    throw new Error("Valid placement and recruiter are required.")
  }

  await prisma.$transaction(async (tx) => {
    const placement = await tx.placement.findUnique({
      where: { id: cleanPlacementId },
      include: {
        candidate: true,
        company: true,
        operationsPayout: true,
      },
    })

    if (!placement) {
      throw new Error("Placement not found.")
    }

    if (!canReassignRecruiterPayout(placement.recruiterPaymentStatus)) {
      throw new Error("Recruiter payout has already been marked as Paid and cannot be reassigned.")
    }

    if (placement.recruiterId === cleanRecruiterId) {
      throw new Error("The selected recruiter is already assigned to this placement.")
    }

    const newRecruiter = await tx.user.findFirst({
      where: {
        id: cleanRecruiterId,
        role: { in: ["RECRUITER", "ASSOCIATE_PARTNER"] },
        status: "ACTIVE",
      },
      select: {
        id: true,
        commissionPercentage: true,
      },
    })

    if (!newRecruiter) {
      throw new Error("Selected recruiter is invalid or inactive.")
    }

    const newCommPct = newRecruiter.commissionPercentage || 0
    const {
      recruiterShare: newRecruiterShare,
      talentonusShare: newTalentonusShare,
      operationsShareAmount: recalculatedOpsShare,
    } = calculateSharesFromPlacementValue(placement.placementValue, newCommPct)

    const updatedPlacement = await tx.placement.updateMany({
      where: {
        id: placement.id,
        recruiterPaymentStatus: "PENDING",
      },
      data: {
        recruiterId: newRecruiter.id,
        recruiterCommissionPercentage: newCommPct,
        recruiterShare: newRecruiterShare,
        talentonusShare: newTalentonusShare,
      },
    })

    if (updatedPlacement.count === 0) {
      throw new Error("Recruiter payout has already been marked as Paid and cannot be reassigned.")
    }

    const previousOpsShare = placement.operationsPayout?.amount ?? 0
    let newOpsShare = previousOpsShare

    // Sync pending OperationsPayout if present & unpaid; never modify Paid operations payout
    if (placement.operationsPayout && canReassignOperationsPayout(placement.operationsPayout.status)) {
      newOpsShare = recalculatedOpsShare
      if (newOpsShare > 0) {
        await tx.operationsPayout.updateMany({
          where: {
            id: placement.operationsPayout.id,
            status: "PENDING",
          },
          data: { amount: newOpsShare },
        })
      } else {
        await tx.operationsPayout.deleteMany({
          where: {
            id: placement.operationsPayout.id,
            status: "PENDING",
          },
        })
      }
    }

    await tx.payoutAllocationAudit.create({
      data: {
        placementId: placement.id,
        applicationId: placement.applicationId,
        actionType: "RECRUITER_REASSIGNED",
        changedById: adminUser.id!,
        previousRecruiterId: placement.recruiterId,
        newRecruiterId: newRecruiter.id,
        previousAssociatePartnerId: placement.operationsPayout?.associatePartnerId ?? null,
        newAssociatePartnerId: placement.operationsPayout?.associatePartnerId ?? null,
        previousRecruiterShare: placement.recruiterShare,
        newRecruiterShare,
        previousOperationsShare: previousOpsShare,
        newOperationsShare: newOpsShare,
        note: "Admin reassigned pending recruiter payout",
      },
    })
  })

  revalidatePayoutPaths()
  return { success: true }
}

export async function reassignOperationsPartner(
  placementId: string,
  newAssociatePartnerId: string | null
) {
  const session = await getServerSession(authOptions)
  const adminUser = session?.user as { id?: string; role?: string } | undefined
  if (!session || !canManagePayoutAllocations(adminUser?.role) || !adminUser?.id) {
    throw new Error("Unauthorized")
  }

  const cleanPlacementId = normalizeOptionalId(placementId)
  if (!cleanPlacementId) {
    throw new Error("Valid placement is required.")
  }
  const targetApId = normalizeOptionalId(newAssociatePartnerId)

  await prisma.$transaction(async (tx) => {
    const placement = await tx.placement.findUnique({
      where: { id: cleanPlacementId },
      include: {
        candidate: true,
        company: true,
        operationsPayout: true,
      },
    })

    if (!placement) {
      throw new Error("Placement not found.")
    }

    if (placement.operationsPayout && !canReassignOperationsPayout(placement.operationsPayout.status)) {
      throw new Error(
        "Operations Share Payout has already been marked as Paid and cannot be reassigned."
      )
    }

    const currentApId = placement.operationsPayout?.associatePartnerId ?? null
    if (currentApId === targetApId) {
      throw new Error("This Associate Partner allocation is already active for this placement.")
    }

    if (targetApId) {
      const validAp = await tx.user.findFirst({
        where: {
          id: targetApId,
          role: "ASSOCIATE_PARTNER",
          status: "ACTIVE",
        },
        select: { id: true },
      })
      if (!validAp) {
        throw new Error("Selected Associate Partner is invalid or inactive.")
      }
    }

    const previousOpsShare = placement.operationsPayout?.amount ?? 0
    let newOpsShare = 0

    if (targetApId) {
      const candidateName = `${placement.candidate.firstName} ${placement.candidate.lastName || ""}`.trim()
      const companyName = placement.company.name

      if (placement.operationsPayout) {
        newOpsShare = placement.operationsPayout.amount
        const updatedOps = await tx.operationsPayout.updateMany({
          where: {
            id: placement.operationsPayout.id,
            status: "PENDING",
          },
          data: {
            associatePartnerId: targetApId,
            candidateName,
            companyName,
          },
        })
        if (updatedOps.count === 0) {
          throw new Error(
            "Operations Share Payout has already been marked as Paid and cannot be reassigned."
          )
        }
      } else {
        newOpsShare = calculateOperationsShare(placement.talentonusShare)
        if (newOpsShare <= 0) {
          throw new Error("Cannot allocate Associate Partner because the available Operations Share is ₹0.")
        }
        await tx.operationsPayout.create({
          data: {
            placementId: placement.id,
            associatePartnerId: targetApId,
            amount: newOpsShare,
            candidateName,
            companyName,
          },
        })
      }
    } else if (placement.operationsPayout) {
      const deletedOps = await tx.operationsPayout.deleteMany({
        where: {
          id: placement.operationsPayout.id,
          status: "PENDING",
        },
      })
      if (deletedOps.count === 0) {
        throw new Error(
          "Operations Share Payout has already been marked as Paid and cannot be reassigned."
        )
      }
      newOpsShare = 0
    }

    await tx.payoutAllocationAudit.create({
      data: {
        placementId: placement.id,
        applicationId: placement.applicationId,
        actionType: "ASSOCIATE_PARTNER_REASSIGNED",
        changedById: adminUser.id!,
        previousRecruiterId: placement.recruiterId,
        newRecruiterId: placement.recruiterId,
        previousAssociatePartnerId: currentApId,
        newAssociatePartnerId: targetApId,
        previousRecruiterShare: placement.recruiterShare,
        newRecruiterShare: placement.recruiterShare,
        previousOperationsShare: previousOpsShare,
        newOperationsShare: newOpsShare,
        note: targetApId
          ? "Admin updated Associate Partner operations share allocation"
          : "Admin cleared Associate Partner allocation; full Talentonus stack retained",
      },
    })
  })

  revalidatePayoutPaths()
  return { success: true }
}
