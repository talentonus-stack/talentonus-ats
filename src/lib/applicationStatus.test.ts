import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import {
  APPLICATION_STATUS_OPTIONS,
  PIPELINE_STATUSES,
  canEditApplicationStatus,
  formatApplicationStatusLabel,
  getInterviewRoundForStatus,
  isValidApplicationStatus,
  requiresPreviousInterviewOutcome,
} from "./applicationStatus"

test("application status options cover all 13 approved statuses with exact labels", () => {
  assert.deepEqual(
    APPLICATION_STATUS_OPTIONS.map((o) => o.label),
    [
      "Submitted",
      "Screening",
      "Shortlisted",
      "Submitted to Client",
      "L1 Scheduled",
      "L1 Cleared",
      "L2 Scheduled",
      "L2 Cleared",
      "Final Round Scheduled",
      "Selected",
      "Rejected",
      "Joined",
      "Backed Out",
    ]
  )
  assert.equal(PIPELINE_STATUSES.length, 13)
})

test("isValidApplicationStatus accepts only valid Prisma ApplicationStatus values", () => {
  for (const status of PIPELINE_STATUSES) {
    assert.equal(isValidApplicationStatus(status), true)
  }
  assert.equal(isValidApplicationStatus("UNKNOWN"), false)
  assert.equal(isValidApplicationStatus("submitted"), false)
  assert.equal(isValidApplicationStatus(null), false)
  assert.equal(isValidApplicationStatus(undefined), false)
})

test("canEditApplicationStatus enforces Admin and Associate Partner roles only", () => {
  assert.equal(canEditApplicationStatus("ADMIN"), true)
  assert.equal(canEditApplicationStatus("ASSOCIATE_PARTNER"), true)
  assert.equal(canEditApplicationStatus("RECRUITER"), false)
  assert.equal(canEditApplicationStatus("CANDIDATE"), false)
  assert.equal(canEditApplicationStatus(null), false)
  assert.equal(canEditApplicationStatus(undefined), false)
})

test("interview transition helpers map scheduled stages and labels cleanly", () => {
  assert.equal(requiresPreviousInterviewOutcome("L1_SCHEDULED"), "L1")
  assert.equal(requiresPreviousInterviewOutcome("L2_SCHEDULED"), "L2")
  assert.equal(requiresPreviousInterviewOutcome("SHORTLISTED"), "")
  assert.equal(getInterviewRoundForStatus("L1_SCHEDULED"), "L1")
  assert.equal(getInterviewRoundForStatus("L2_SCHEDULED"), "L2")
  assert.equal(getInterviewRoundForStatus("FINAL_ROUND_SCHEDULED"), "FINAL_ROUND")
  assert.equal(getInterviewRoundForStatus("SUBMITTED"), null)
  assert.equal(formatApplicationStatusLabel("SUBMITTED_TO_CLIENT"), "Submitted to Client")
  assert.equal(formatApplicationStatusLabel("BACKED_OUT"), "Backed Out")
})

test("recruiter candidates page stays read-only and does not render editable badge", () => {
  const recruiterListingPath = path.resolve(
    process.cwd(),
    "src/app/recruiter/candidates/CandidateListingClient.tsx"
  )
  const content = fs.readFileSync(recruiterListingPath, "utf8")
  assert.equal(content.includes("EditableApplicationStatusBadge"), false)
})
