export const OPERATIONS_SHARE_RATE = 0.25

export type PlacementShareCalculation = {
  placementValue: number
  recruiterShare: number
  talentonusShare: number
  operationsShareAmount: number
  talentonusRetainedShare: number
}

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function assertValidPercentage(value: number, fieldName: string): number {
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw new Error(`${fieldName} must be between 0% and 100%.`)
  }
  return value
}

export function calculateOperationsShare(talentonusShare: number): number {
  if (!Number.isFinite(talentonusShare) || talentonusShare <= 0) return 0
  return roundCurrency(talentonusShare * OPERATIONS_SHARE_RATE)
}

export function calculateTalentonusRetainedShare(
  talentonusShare: number,
  operationsShareAmount: number
): number {
  const safeTalentonus = Number.isFinite(talentonusShare) ? talentonusShare : 0
  const safeOps = Number.isFinite(operationsShareAmount) ? operationsShareAmount : 0
  return roundCurrency(safeTalentonus - safeOps)
}

export function calculateSharesFromPlacementValue(
  placementValue: number,
  recruiterCommissionPercentage: number
): PlacementShareCalculation {
  const safePlacementValue = Number.isFinite(placementValue) && placementValue >= 0
    ? roundCurrency(placementValue)
    : 0
  const validRecruiterComm = assertValidPercentage(
    Number.isFinite(recruiterCommissionPercentage) ? recruiterCommissionPercentage : 0,
    "Recruiter commission percentage"
  )

  const recruiterShare = roundCurrency(safePlacementValue * (validRecruiterComm / 100))
  const talentonusShare = roundCurrency(safePlacementValue - recruiterShare)
  const operationsShareAmount = calculateOperationsShare(talentonusShare)
  const talentonusRetainedShare = calculateTalentonusRetainedShare(
    talentonusShare,
    operationsShareAmount
  )

  return {
    placementValue: safePlacementValue,
    recruiterShare,
    talentonusShare,
    operationsShareAmount,
    talentonusRetainedShare,
  }
}

export function calculatePlacementShares(
  offeredCTC: number,
  companyFeePercentage: number,
  recruiterCommissionPercentage: number
): PlacementShareCalculation {
  const safeCTC = Number.isFinite(offeredCTC) && offeredCTC >= 0 ? offeredCTC : 0
  const validCompanyFee = assertValidPercentage(
    Number.isFinite(companyFeePercentage) ? companyFeePercentage : 0,
    "Company recruitment fee percentage"
  )

  const placementValue = roundCurrency(safeCTC * (validCompanyFee / 100))
  return calculateSharesFromPlacementValue(placementValue, recruiterCommissionPercentage)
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
