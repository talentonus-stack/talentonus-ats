import test from "node:test"
import assert from "node:assert/strict"
import { JOB_PRIORITY_COLOR_MAPPING, getJobPriorityColorClass } from "./jobPriority"

test("job priority mapping uses approved HEX colours for HIGH, MEDIUM, and LOW", () => {
  assert.equal(JOB_PRIORITY_COLOR_MAPPING.HIGH, "bg-[#D91035]/10 text-[#D91035] border-[#D91035]/25")
  assert.equal(JOB_PRIORITY_COLOR_MAPPING.MEDIUM, "bg-[#D97706]/10 text-[#D97706] border-[#D97706]/25")
  assert.equal(JOB_PRIORITY_COLOR_MAPPING.LOW, "bg-[#475569]/10 text-[#475569] border-[#475569]/25")
})

test("getJobPriorityColorClass returns matching classes and safe fallback", () => {
  assert.equal(getJobPriorityColorClass("HIGH"), JOB_PRIORITY_COLOR_MAPPING.HIGH)
  assert.equal(getJobPriorityColorClass("MEDIUM"), JOB_PRIORITY_COLOR_MAPPING.MEDIUM)
  assert.equal(getJobPriorityColorClass("LOW"), JOB_PRIORITY_COLOR_MAPPING.LOW)
  assert.equal(getJobPriorityColorClass("UNKNOWN"), JOB_PRIORITY_COLOR_MAPPING.LOW)
})
