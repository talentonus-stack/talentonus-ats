import { ApplicationStatus } from "@prisma/client"

export type ApplicationStatusOption = {
  value: ApplicationStatus
  label: string
}

export const APPLICATION_STATUS_OPTIONS: readonly ApplicationStatusOption[] = [
  { value: "SUBMITTED", label: "Submitted" },
  { value: "SCREENING", label: "Screening" },
  { value: "SHORTLISTED", label: "Shortlisted" },
  { value: "SUBMITTED_TO_CLIENT", label: "Submitted to Client" },
  { value: "L1_SCHEDULED", label: "L1 Scheduled" },
  { value: "L1_CLEARED", label: "L1 Cleared" },
  { value: "L2_SCHEDULED", label: "L2 Scheduled" },
  { value: "L2_CLEARED", label: "L2 Cleared" },
  { value: "FINAL_ROUND_SCHEDULED", label: "Final Round Scheduled" },
  { value: "SELECTED", label: "Selected" },
  { value: "REJECTED", label: "Rejected" },
  { value: "JOINED", label: "Joined" },
  { value: "BACKED_OUT", label: "Backed Out" },
] as const

export const PIPELINE_STATUSES: readonly ApplicationStatus[] = APPLICATION_STATUS_OPTIONS.map(
  (option) => option.value
)

const VALID_APPLICATION_STATUS_SET = new Set<string>(PIPELINE_STATUSES)

export function isValidApplicationStatus(status: unknown): status is ApplicationStatus {
  return typeof status === "string" && VALID_APPLICATION_STATUS_SET.has(status)
}

export function canEditApplicationStatus(role?: string | null): boolean {
  return role === "ADMIN" || role === "ASSOCIATE_PARTNER"
}

export function requiresPreviousInterviewOutcome(currentStatus: string): "" | "L1" | "L2" {
  if (currentStatus === "L1_SCHEDULED") return "L1"
  if (currentStatus === "L2_SCHEDULED") return "L2"
  return ""
}

export function getInterviewRoundForStatus(status: string): "L1" | "L2" | "FINAL_ROUND" | null {
  if (status === "L1_SCHEDULED") return "L1"
  if (status === "L2_SCHEDULED") return "L2"
  if (status === "FINAL_ROUND_SCHEDULED") return "FINAL_ROUND"
  return null
}

export function formatApplicationStatusLabel(status: string): string {
  const match = APPLICATION_STATUS_OPTIONS.find((option) => option.value === status)
  if (match) return match.label
  return status.replace(/_/g, " ")
}
