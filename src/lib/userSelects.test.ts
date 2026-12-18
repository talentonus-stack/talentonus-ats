import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import {
  SAFE_USER_LIST_SELECT,
  SAFE_USER_PROFILE_SELECT,
  SAFE_USER_SUMMARY_SELECT,
} from "./userSelects"

const SECRET_FIELDS = ["password", "otp", "otpExpiry"] as const

test("safe user select constants never include secret fields", () => {
  const selects = {
    SAFE_USER_SUMMARY_SELECT,
    SAFE_USER_LIST_SELECT,
    SAFE_USER_PROFILE_SELECT,
  }

  for (const [name, projection] of Object.entries(selects)) {
    for (const secret of SECRET_FIELDS) {
      assert.equal(
        secret in projection,
        false,
        `${name} must not include secret field "${secret}"`
      )
    }

    for (const [field, enabled] of Object.entries(projection)) {
      assert.equal(enabled, true, `${name}.${field} must be true`)
    }
  }
})

test("safe user select constants include expected non-secret fields", () => {
  assert.deepEqual(Object.keys(SAFE_USER_SUMMARY_SELECT).sort(), [
    "email",
    "id",
    "name",
  ])
  assert.equal("role" in SAFE_USER_LIST_SELECT, true)
  assert.equal("status" in SAFE_USER_LIST_SELECT, true)
  assert.equal("commissionPercentage" in SAFE_USER_PROFILE_SELECT, true)
})

function collectTsFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  const files: string[] = []
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      files.push(...collectTsFiles(fullPath))
    } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith(".test.ts")) {
      files.push(fullPath)
    }
  }
  return files
}

test("no route or server component uses unfiltered User relation includes", () => {
  const srcRoot = path.resolve(process.cwd(), "src")
  const files = collectTsFiles(srcRoot)
  const forbiddenInclude = /\b(recruiter|associatePartner|user|requestedBy|resolvedBy)\s*:\s*true\b/

  for (const file of files) {
    const content = fs.readFileSync(file, "utf8")
    const relPath = path.relative(process.cwd(), file)
    assert.equal(
      forbiddenInclude.test(content),
      false,
      `${relPath} must use an explicit select instead of unfiltered User relation include`
    )
  }
})
