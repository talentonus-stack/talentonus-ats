import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import {
  OPERATIONS_SHARE_RATE,
  calculateOperationsShare,
  calculatePlacementShares,
  calculateSharesFromPlacementValue,
  calculateTalentonusRetainedShare,
  canManagePayoutAllocations,
  canReassignOperationsPayout,
  canReassignRecruiterPayout,
  isAssociatePartnerEligible,
  isRecruiterRoleEligible,
  normalizeOptionalId,
  roundCurrency,
} from "./payoutCalculations"

test("calculatePlacementShares preserves exact 60/40/25 Talentonus revenue-sharing formula", () => {
  const shares = calculatePlacementShares(1000000, 7, 40)
  assert.equal(shares.placementValue, 70000)
  assert.equal(shares.recruiterShare, 28000)
  assert.equal(shares.talentonusShare, 42000)
  assert.equal(OPERATIONS_SHARE_RATE, 0.25)
  assert.equal(shares.operationsShareAmount, 10500)
  assert.equal(shares.talentonusRetainedShare, 31500)
  assert.equal(calculateTalentonusRetainedShare(shares.talentonusShare, 0), 42000)
})

test("Admin-direct placement (0% recruiter) allocates 100% stack to Talentonus and 25% of stack when AP assigned", () => {
  const shares = calculatePlacementShares(1000000, 7, 0)
  assert.equal(shares.placementValue, 70000)
  assert.equal(shares.recruiterShare, 0)
  assert.equal(shares.talentonusShare, 70000)
  assert.equal(shares.operationsShareAmount, 17500)
  assert.equal(shares.talentonusRetainedShare, 52500)
})

test("recruiter reassignment recalculates shares cleanly from locked placementValue without floating-point drift", () => {
  const reassigned = calculateSharesFromPlacementValue(70000, 30)
  assert.equal(reassigned.placementValue, 70000)
  assert.equal(reassigned.recruiterShare, 21000)
  assert.equal(reassigned.talentonusShare, 49000)
  assert.equal(reassigned.operationsShareAmount, 12250)
  assert.equal(reassigned.talentonusRetainedShare, 36750)

  const fractional = calculatePlacementShares(1234567, 7, 40)
  assert.equal(fractional.placementValue, 86419.69)
  assert.equal(fractional.recruiterShare, 34567.88)
  assert.equal(fractional.talentonusShare, 51851.81)
  assert.equal(
    roundCurrency(fractional.recruiterShare + fractional.talentonusShare),
    fractional.placementValue
  )
  assert.equal(
    roundCurrency(fractional.operationsShareAmount + fractional.talentonusRetainedShare),
    fractional.talentonusShare
  )
})

test("percentage validation rejects negative or >100% rates and guards zero operations share", () => {
  assert.throws(() => calculatePlacementShares(1000000, -5, 40), /Company recruitment fee percentage/)
  assert.throws(() => calculatePlacementShares(1000000, 105, 40), /Company recruitment fee percentage/)
  assert.throws(() => calculatePlacementShares(1000000, 7, -1), /Recruiter commission percentage/)
  assert.throws(() => calculatePlacementShares(1000000, 7, 101), /Recruiter commission percentage/)
  assert.equal(calculateOperationsShare(0), 0)
  assert.equal(calculateOperationsShare(-500), 0)
})

test("paid locks enforce independent recruiter and operations share status rules", () => {
  assert.equal(canReassignRecruiterPayout("PENDING"), true)
  assert.equal(canReassignRecruiterPayout("PAID"), false)
  assert.equal(canReassignOperationsPayout("PENDING"), true)
  assert.equal(canReassignOperationsPayout(undefined), true)
  assert.equal(canReassignOperationsPayout("PAID"), false)
})

test("role and eligibility helpers enforce Admin-only payout management", () => {
  assert.equal(canManagePayoutAllocations("ADMIN"), true)
  assert.equal(canManagePayoutAllocations("ASSOCIATE_PARTNER"), false)
  assert.equal(canManagePayoutAllocations("RECRUITER"), false)
  assert.equal(canManagePayoutAllocations("CANDIDATE"), false)
  assert.equal(canManagePayoutAllocations(null), false)

  assert.equal(isRecruiterRoleEligible("RECRUITER", "ACTIVE"), true)
  assert.equal(isRecruiterRoleEligible("ASSOCIATE_PARTNER", "ACTIVE"), true)
  assert.equal(isRecruiterRoleEligible("RECRUITER", "INACTIVE"), false)
  assert.equal(isAssociatePartnerEligible("ASSOCIATE_PARTNER", "ACTIVE"), true)
  assert.equal(isAssociatePartnerEligible("RECRUITER", "ACTIVE"), false)
  assert.equal(isAssociatePartnerEligible("ASSOCIATE_PARTNER", "INACTIVE"), false)

  assert.equal(normalizeOptionalId("  ap_123  "), "ap_123")
  assert.equal(normalizeOptionalId("   "), null)
  assert.equal(normalizeOptionalId(null), null)
})

test("associate partner operations share visibility is scoped to logged-in partner", () => {
  const paymentsPage = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/recruiter-payments/page.tsx"),
    "utf8"
  )
  assert.equal(
    paymentsPage.includes("isAdmin ? {} : { associatePartnerId: currentUserId }"),
    true
  )

  const earningsPage = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/recruiter/earnings/page.tsx"),
    "utf8"
  )
  assert.equal(earningsPage.includes("where: { associatePartnerId: userId }"), true)

  const placementsPage = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/placements/page.tsx"),
    "utf8"
  )
  assert.equal(placementsPage.includes("talentonusShare: 0"), true)
})

test("applications route does not auto-allocate via arbitrary findFirst Associate Partner", () => {
  const appRoute = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/api/applications/[id]/route.ts"),
    "utf8"
  )
  assert.equal(
    appRoute.includes("findFirst({ where: { role: 'ASSOCIATE_PARTNER' }"),
    false
  )
  assert.equal(
    appRoute.includes("Only Admin can allocate Associate Partners."),
    true
  )
})
