import type { Prisma } from "@prisma/client"

/** Minimal safe User projection for relation includes (excludes password, OTP, and terms). */
export const SAFE_USER_SUMMARY_SELECT = {
  id: true,
  name: true,
  email: true,
} satisfies Prisma.UserSelect

/** Safe User projection for admin user directory listings (excludes password and OTP secrets). */
export const SAFE_USER_LIST_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  status: true,
  lastLogin: true,
  createdAt: true,
} satisfies Prisma.UserSelect

/** Safe User projection for profile, settings, and recruiter management views (excludes password and OTP secrets). */
export const SAFE_USER_PROFILE_SELECT = {
  id: true,
  role: true,
  name: true,
  email: true,
  mobile: true,
  location: true,
  status: true,
  lastLogin: true,
  createdAt: true,
  updatedAt: true,
  commissionPercentage: true,
  paymentTermsDays: true,
  paymentReleaseCondition: true,
  recruiterType: true,
  agreementSigned: true,
  agreementDate: true,
  agreementExpiryDate: true,
} satisfies Prisma.UserSelect
