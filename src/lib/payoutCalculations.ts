export const OPERATIONS_SHARE_RATE = 0.25

export type PlacementShareCalculation = {
  placementValue: number
  recruiterShare: number
  talentonusShare: number
  operationsShareAmount: number
}

export function calculatePlacementShares(
  offeredCTC: number,
  companyFeePercentage: number,
  recruiterCommissionPercentage: number
): PlacementShareCalculation {
  const safeCTC = Number.isFinite(offeredCTC) ? offeredCTC : 0
  const safeCompanyFee = Number.isFinite(companyFeePercentage) ? companyFeePercentage : 0
  const safeRecruiterComm = Number.isFinite(recruiterCommissionPercentage) ? recruiterCommissionPercentage : 0

  const placementValue = safeCTC * (safeCompanyFee / 100)
  const recruiterShare = placementValue * (safeRecruiterComm / 100)
  const talentonusShare = placementValue - recruiterShare
  const operationsShareAmount = talentonusShare * OPERATIONS_SHARE_RATE

  return {
    placementValue,
    recruiterShare,
    talentonusShare,
    operationsShareAmount,
  }
}

export function canReassignRecruiterPayout(recruiterPaymentStatus: string | null | undefined): boolean {
  return recruiterPaymentStatus !== "PAID"
}

export function canReassignOperationsPayout(operationsPayoutStatus: string | null | undefined): boolean {
  return operationsPayoutStatus !== "PAID"
}

export function canManagePayoutAllocations(role?: string | null): boolean {
  return role === "ADMIN"
}

export function isRecruiterRoleEligible(role?: string | null, status?: string | null): boolean {
  return (role === "RECRUITER" || role === "ASSOCIATE_PARTNER") && status === "ACTIVE"
}

export function isAssociatePartnerEligible(role?: string | null, status?: string | null): boolean {
  return role === "ASSOCIATE_PARTNER" && status === "ACTIVE"
}

export function normalizeOptionalId(id: unknown): string | null {
  if (typeof id !== "string") return null
  const trimmed = id.trim()
  return trimmed.length > 0 ? trimmed : null
}
