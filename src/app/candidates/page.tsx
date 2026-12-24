import React, { Suspense, cache } from "react"
import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import Link from "next/link"
import { authOptions } from "@/lib/auth"
import CandidateActions from "./CandidateActions"
import PageHeader from "@/components/PageHeader"
import { Users } from "lucide-react"
import CandidateFilters from "@/components/CandidateFilters"
import { Prisma } from "@prisma/client"
import EditableApplicationStatusBadge from "@/components/EditableApplicationStatusBadge"
import { canEditApplicationStatus } from "@/lib/applicationStatus"
import { logSectionPerf, measureDb, startPerfTimer } from "@/lib/perf"

export const dynamic = "force-dynamic"

const formatSalary = (salary: string | null) => {
  if (!salary) return "N/A"
  if (salary.includes("₹")) return salary
  const cleaned = salary.replace(/\$/g, "")
  const num = parseFloat(cleaned.replace(/,/g, ""))
  if (!isNaN(num)) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumSignificantDigits: 21,
    }).format(num)
  }
  return `₹${cleaned}`
}

const getActiveCandidateUsers = cache(async () => {
  return prisma.user.findMany({
    where: { status: "ACTIVE", role: { in: ["RECRUITER", "ASSOCIATE_PARTNER"] } },
    select: { id: true, name: true, email: true, role: true },
    orderBy: { name: "asc" },
  })
})

async function CandidateFiltersSection() {
  const startedAt = startPerfTimer()
  const {
    data: [activeJobs, activeUsers],
    dbMs,
    coldPool,
  } = await measureDb(() =>
    Promise.all([
      prisma.job.findMany({
        where: { status: "OPEN" },
        select: { id: true, title: true },
        orderBy: { postedDate: "desc" },
      }),
      getActiveCandidateUsers(),
    ])
  )

  logSectionPerf({
    route: "/candidates",
    section: "CandidateFilters",
    startedAt,
    coldPool,
    dbMs,
    queries: 2,
  })

  const activeRecruiters = activeUsers.map((u) => ({ id: u.id, name: u.name }))
  return <CandidateFilters jobs={activeJobs} recruiters={activeRecruiters} />
}

function CandidateFiltersSkeleton() {
  return (
    <div className="h-[104px] bg-primary-lighter rounded-2xl border border-border p-6 mb-6 shadow-sm animate-pulse" />
  )
}

function CandidatesTableSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-primary-lighter shadow-lg p-6 space-y-4 animate-pulse" aria-busy="true">
      <div className="h-5 w-44 rounded bg-[#0D0D0D]/10" />
      {Array.from({ length: 6 }).map((_, idx) => (
        <div key={idx} className="h-12 w-full rounded-lg bg-[#F5F5F5]" />
      ))}
    </div>
  )
}

type CandidateQueryRow = {
  id: string
  firstName: string
  lastName: string | null
  email: string
  phone: string | null
  experience: string | null
  currentSalary: string | null
  expectedSalary: string | null
  noticePeriod: string | null
  recruiterName: string | null
  latestAppId: string | null
  latestAppStatus: string | null
  latestAppJobTitle: string | null
  totalCount: bigint | number
}

async function CandidatesTableSection({
  nameFilter,
  jobFilter,
  stageFilter,
  recruiterFilter,
  requestedPage,
  userRole,
}: {
  nameFilter?: string
  jobFilter?: string
  stageFilter?: string
  recruiterFilter?: string
  requestedPage: number
  userRole?: string
}) {
  const startedAt = startPerfTimer()
  const isAdmin = userRole === "ADMIN"
  const useBrandTheme = isAdmin || userRole === "ASSOCIATE_PARTNER"
  const canEditStatus = canEditApplicationStatus(userRole)

  let nameSql = Prisma.empty
  if (nameFilter && nameFilter.trim()) {
    const trimmed = nameFilter.trim()
    const parts = trimmed.split(/\s+/)
    if (parts.length === 1) {
      const pattern = `%${parts[0]}%`
      nameSql = Prisma.sql`AND (c."firstName" ILIKE ${pattern} OR c."lastName" ILIKE ${pattern})`
    } else {
      const firstPattern = `%${parts[0]}%`
      const lastPattern = `%${parts.slice(1).join(" ")}%`
      const fullPattern = `%${trimmed}%`
      nameSql = Prisma.sql`AND ((c."firstName" ILIKE ${firstPattern} AND c."lastName" ILIKE ${lastPattern}) OR c."firstName" ILIKE ${fullPattern} OR c."lastName" ILIKE ${fullPattern})`
    }
  }

  const recruiterSql = recruiterFilter
    ? Prisma.sql`AND c."recruiterId" = ${recruiterFilter}`
    : Prisma.empty
  const jobSql = jobFilter
    ? Prisma.sql`AND latest_app."jobId" = ${jobFilter}`
    : Prisma.empty
  const stageSql = stageFilter
    ? Prisma.sql`AND latest_app."status" = ${stageFilter}::"ApplicationStatus"`
    : Prisma.empty

  const hasAppFilter = Boolean(jobFilter || stageFilter)
  const take = 25
  const skipAttempt = (requestedPage - 1) * take

  const fetchUnfilteredCandidatesPage = (limit: number, offset: number) =>
    prisma.$queryRaw<Omit<CandidateQueryRow, "totalCount">[]>`
      WITH page_candidates AS (
        SELECT
          c."id",
          c."firstName",
          c."lastName",
          c."email",
          c."phone",
          c."experience",
          c."currentSalary",
          c."expectedSalary",
          c."noticePeriod",
          c."recruiterId",
          c."createdAt"
        FROM "Candidate" c
        WHERE c."status" = 'ACTIVE'
          ${nameSql}
          ${recruiterSql}
        ORDER BY c."createdAt" DESC
        LIMIT ${limit}
        OFFSET ${offset}
      )
      SELECT
        pc."id",
        pc."firstName",
        pc."lastName",
        pc."email",
        pc."phone",
        pc."experience",
        pc."currentSalary",
        pc."expectedSalary",
        pc."noticePeriod",
        u."name" AS "recruiterName",
        latest_app."id" AS "latestAppId",
        latest_app."status"::text AS "latestAppStatus",
        latest_app."jobTitle" AS "latestAppJobTitle"
      FROM page_candidates pc
      LEFT JOIN "User" u ON u."id" = pc."recruiterId"
      LEFT JOIN LATERAL (
        SELECT
          a."id",
          a."status",
          j."title" AS "jobTitle"
        FROM "Application" a
        INNER JOIN "Job" j ON j."id" = a."jobId"
        WHERE a."candidateId" = pc."id"
        ORDER BY a."createdAt" DESC, a."id" DESC
        LIMIT 1
      ) latest_app ON TRUE
      ORDER BY pc."createdAt" DESC
    `

  const fetchFilteredCandidatesPage = (limit: number, offset: number) =>
    prisma.$queryRaw<CandidateQueryRow[]>`
      WITH filtered_candidates AS (
        SELECT
          c."id",
          c."firstName",
          c."lastName",
          c."email",
          c."phone",
          c."experience",
          c."currentSalary",
          c."expectedSalary",
          c."noticePeriod",
          c."recruiterId",
          c."createdAt",
          latest_app."id" AS "latestAppId",
          latest_app."status"::text AS "latestAppStatus",
          latest_app."jobId" AS "latestAppJobId"
        FROM "Candidate" c
        INNER JOIN LATERAL (
          SELECT
            a."id",
            a."jobId",
            a."status"
          FROM "Application" a
          WHERE a."candidateId" = c."id"
          ORDER BY a."createdAt" DESC, a."id" DESC
          LIMIT 1
        ) latest_app ON TRUE
        WHERE c."status" = 'ACTIVE'
          ${nameSql}
          ${recruiterSql}
          ${jobSql}
          ${stageSql}
      ),
      total AS (
        SELECT COUNT(*) AS "totalCount" FROM filtered_candidates
      ),
      paged AS (
        SELECT * FROM filtered_candidates
        ORDER BY "createdAt" DESC
        LIMIT ${limit}
        OFFSET ${offset}
      )
      SELECT
        p."id",
        p."firstName",
        p."lastName",
        p."email",
        p."phone",
        p."experience",
        p."currentSalary",
        p."expectedSalary",
        p."noticePeriod",
        u."name" AS "recruiterName",
        p."latestAppId",
        p."latestAppStatus",
        j."title" AS "latestAppJobTitle",
        t."totalCount"
      FROM paged p
      CROSS JOIN total t
      LEFT JOIN "User" u ON u."id" = p."recruiterId"
      INNER JOIN "Job" j ON j."id" = p."latestAppJobId"
      ORDER BY p."createdAt" DESC
    `

  const mapRowsToCandidates = (rows: Omit<CandidateQueryRow, "totalCount">[]) =>
    rows.map((row) => ({
      id: row.id,
      firstName: row.firstName,
      lastName: row.lastName,
      email: row.email,
      phone: row.phone,
      experience: row.experience,
      currentSalary: row.currentSalary,
      expectedSalary: row.expectedSalary,
      noticePeriod: row.noticePeriod,
      recruiter: row.recruiterName !== null ? { name: row.recruiterName } : null,
      applications:
        row.latestAppId && row.latestAppStatus && row.latestAppJobTitle
          ? [
              {
                id: row.latestAppId,
                status: row.latestAppStatus,
                job: { title: row.latestAppJobTitle },
              },
            ]
          : [],
    }))

  const {
    data: { activeUsers, initialRows, directTotalCount },
    dbMs,
    coldPool,
  } = await measureDb(async () => {
    if (!hasAppFilter) {
      const [users, countRows, pageRows] = await Promise.all([
        isAdmin ? getActiveCandidateUsers() : Promise.resolve([]),
        prisma.$queryRaw<{ totalCount: bigint | number }[]>`
          SELECT COUNT(*) AS "totalCount"
          FROM "Candidate" c
          WHERE c."status" = 'ACTIVE'
            ${nameSql}
            ${recruiterSql}
        `.catch((e) => {
          console.error("Failed to count candidates", e)
          return [{ totalCount: 0 }]
        }),
        fetchUnfilteredCandidatesPage(take, skipAttempt).catch((e) => {
          console.error("Failed to load candidates", e)
          return [] as Omit<CandidateQueryRow, "totalCount">[]
        }),
      ])
      return {
        activeUsers: users,
        initialRows: pageRows,
        directTotalCount: Number(countRows[0]?.totalCount ?? 0),
      }
    }

    const [users, filteredRows] = await Promise.all([
      isAdmin ? getActiveCandidateUsers() : Promise.resolve([]),
      fetchFilteredCandidatesPage(take, skipAttempt).catch((e) => {
        console.error("Failed to load candidates", e)
        return [] as CandidateQueryRow[]
      }),
    ])
    return {
      activeUsers: users,
      initialRows: filteredRows as Omit<CandidateQueryRow, "totalCount">[],
      directTotalCount: filteredRows.length > 0 ? Number(filteredRows[0].totalCount) : null,
    }
  })

  const associatePartners = isAdmin
    ? activeUsers
        .filter((u) => u.role === "ASSOCIATE_PARTNER")
        .map((u) => ({ id: u.id, name: u.name, email: u.email }))
    : []

  let candidates = mapRowsToCandidates(initialRows)
  let totalCount = directTotalCount ?? 0
  let totalPages = 1
  let currentPage = requestedPage

  if (hasAppFilter && initialRows.length === 0 && requestedPage > 1) {
    try {
      const countRows = await prisma.$queryRaw<{ totalCount: bigint | number }[]>`
        SELECT COUNT(*) AS "totalCount"
        FROM "Candidate" c
        INNER JOIN LATERAL (
          SELECT
            a."jobId",
            a."status"
          FROM "Application" a
          WHERE a."candidateId" = c."id"
          ORDER BY a."createdAt" DESC, a."id" DESC
          LIMIT 1
        ) latest_app ON TRUE
        WHERE c."status" = 'ACTIVE'
          ${nameSql}
          ${recruiterSql}
          ${jobSql}
          ${stageSql}
      `
      totalCount = Number(countRows[0]?.totalCount ?? 0)
      if (totalCount > 0) {
        totalPages = Math.ceil(totalCount / take)
        currentPage = totalPages
        const actualSkip = (currentPage - 1) * take
        const fallbackRows = await fetchFilteredCandidatesPage(take, actualSkip)
        candidates = mapRowsToCandidates(fallbackRows)
      }
    } catch (e) {
      console.error("Failed to load fallback candidates page", e)
    }
  } else if (!hasAppFilter && initialRows.length === 0 && totalCount > 0 && requestedPage > 1) {
    try {
      totalPages = Math.ceil(totalCount / take)
      currentPage = totalPages
      const actualSkip = (currentPage - 1) * take
      const fallbackRows = await fetchUnfilteredCandidatesPage(take, actualSkip)
      candidates = mapRowsToCandidates(fallbackRows)
    } catch (e) {
      console.error("Failed to load fallback candidates page", e)
    }
  } else if (totalCount > 0) {
    totalPages = Math.ceil(totalCount / take)
  }

  logSectionPerf({
    route: "/candidates",
    section: "CandidatesTable",
    startedAt,
    coldPool,
    dbMs,
    queries: !hasAppFilter ? (isAdmin ? 3 : 2) : isAdmin ? 2 : 1,
  })

  const buildPageUrl = (page: number) => {
    const params = new URLSearchParams()
    if (nameFilter) params.set("name", nameFilter)
    if (jobFilter) params.set("jobId", jobFilter)
    if (stageFilter) params.set("stage", stageFilter)
    if (recruiterFilter) params.set("recruiterId", recruiterFilter)
    params.set("page", page.toString())
    return `/candidates?${params.toString()}`
  }

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-border bg-primary-lighter shadow-lg">
        <div className="overflow-x-auto">
          <table className="w-full table-fixed divide-y divide-border">
            <thead className="bg-primary-lighter/50">
              <tr>
                <th className="w-[20%] px-4 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Candidate Info</th>
                <th className="w-[10%] px-4 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Experience</th>
                <th className="w-[15%] px-4 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Salary Info (C/E)</th>
                <th className="w-[10%] px-4 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Notice</th>
                <th className="w-[20%] px-4 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Applied Job</th>
                <th className="w-[15%] px-4 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Recruiter</th>
                <th className="w-[10%] px-4 py-4 text-right text-xs font-semibold text-muted uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-primary-lighter">
              {candidates.map((candidate) => {
                const latestApp = candidate.applications[0]
                return (
                  <tr key={candidate.id} className="hover:bg-primary/50 transition-colors group">
                    <td className="px-4 py-4 text-sm truncate" title={`${candidate.firstName} ${candidate.lastName || ""}`}>
                      <Link href={`/candidates/${candidate.id}`} prefetch={false} className="font-semibold text-light group-hover:text-accent transition-colors truncate block">
                        {candidate.firstName} {candidate.lastName || ""}
                      </Link>
                      <div className={`text-xs mt-1 truncate ${useBrandTheme ? "text-muted" : "text-gray-500"}`} title={candidate.email}>{candidate.email}</div>
                      <div className={`text-xs truncate ${useBrandTheme ? "text-muted" : "text-gray-500"}`} title={candidate.phone || "No phone"}>{candidate.phone || "No phone"}</div>
                    </td>
                    <td className="px-4 py-4 text-sm font-medium text-light group-hover:text-accent transition-colors truncate" title={candidate.experience || "N/A"}>
                      {candidate.experience || "N/A"}
                    </td>
                    <td className="px-4 py-4 text-xs text-muted truncate">
                      <div className="truncate" title={`Cur: ${formatSalary(candidate.currentSalary)}`}>Cur: <span className="font-medium text-light">{formatSalary(candidate.currentSalary)}</span></div>
                      <div className="truncate" title={`Exp: ${formatSalary(candidate.expectedSalary)}`}>Exp: <span className="font-medium text-light">{formatSalary(candidate.expectedSalary)}</span></div>
                    </td>
                    <td className="px-4 py-4 text-sm font-medium text-light group-hover:text-accent transition-colors truncate" title={candidate.noticePeriod || "N/A"}>
                      {candidate.noticePeriod || "N/A"}
                    </td>
                    <td className="px-4 py-4 text-sm font-medium text-light group-hover:text-accent transition-colors">
                      {latestApp ? (
                        <div className="flex flex-col min-w-0">
                          <span className="font-medium truncate" title={latestApp.job.title}>{latestApp.job.title}</span>
                          <div className="mt-1 flex">
                            <EditableApplicationStatusBadge
                              key={`${latestApp.id}:${latestApp.status}`}
                              applicationId={latestApp.id}
                              initialStatus={latestApp.status}
                              candidateName={`${candidate.firstName} ${candidate.lastName || ""}`.trim()}
                              canEdit={canEditStatus}
                              isAdmin={isAdmin}
                              associatePartners={associatePartners}
                              useBrandTheme={useBrandTheme}
                            />
                          </div>
                        </div>
                      ) : (
                        <span className={useBrandTheme ? "text-muted" : "text-gray-400"}>Not applied</span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-sm text-muted truncate" title={candidate.recruiter?.name || "System/Admin"}>
                      {candidate.recruiter ? candidate.recruiter.name : "System/Admin"}
                    </td>
                    <td className="px-4 py-4 text-right text-sm font-medium">
                      <CandidateActions candidate={candidate} isAdmin={isAdmin} />
                    </td>
                  </tr>
                )
              })}
              {candidates.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-sm text-muted text-center">No candidates found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {totalCount > 25 && (
        <div className="flex items-center justify-between border-t border-border bg-primary-lighter px-4 py-2.5">
          <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
            <div>
              <p className="text-xs text-muted">
                Showing <span className="font-medium text-light">{(currentPage - 1) * take + 1}</span>&ndash;<span className="font-medium text-light">{Math.min(currentPage * take, totalCount)}</span> of <span className="font-medium text-light">{totalCount}</span> candidates
              </p>
            </div>
            <div>
              <nav className="flex items-center gap-1.5" aria-label="Pagination">
                <Link
                  href={currentPage > 1 ? buildPageUrl(currentPage - 1) : "#"}
                  className={`inline-flex items-center justify-center h-8 px-2.5 text-xs font-medium rounded-md border transition-colors focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-primary-lighter ${
                    currentPage <= 1
                      ? `border-border/50 cursor-not-allowed bg-primary-lighter/50 ${useBrandTheme ? "text-muted/50" : "text-gray-600"}`
                      : `border-border text-muted hover:text-light bg-transparent ${useBrandTheme ? "hover:border-[#0D0D0D]/30" : "hover:border-gray-500"}`
                  }`}
                  aria-disabled={currentPage <= 1}
                  {...(currentPage <= 1 ? { tabIndex: -1 } : {})}
                >
                  Previous
                </Link>

                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 2)
                  .map((p, i, arr) => {
                    const isCurrent = p === currentPage
                    const showEllipsisBefore = i > 0 && arr[i - 1] !== p - 1

                    return (
                      <React.Fragment key={p}>
                        {showEllipsisBefore && (
                          <span className="inline-flex items-center justify-center h-8 px-2 text-xs font-medium text-muted">
                            ...
                          </span>
                        )}
                        <Link
                          href={buildPageUrl(p)}
                          className={`inline-flex items-center justify-center h-8 min-w-[32px] px-2.5 text-xs font-medium rounded-md border transition-colors focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-primary-lighter ${
                            isCurrent
                              ? "border-accent/30 bg-accent/10 text-accent z-10"
                              : `border-border text-muted hover:text-light bg-transparent ${useBrandTheme ? "hover:border-[#0D0D0D]/30" : "hover:border-gray-500"}`
                          }`}
                          aria-current={isCurrent ? "page" : undefined}
                        >
                          {p}
                        </Link>
                      </React.Fragment>
                    )
                  })}

                <Link
                  href={currentPage < totalPages ? buildPageUrl(currentPage + 1) : "#"}
                  className={`inline-flex items-center justify-center h-8 px-2.5 text-xs font-medium rounded-md border transition-colors focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 focus:ring-offset-primary-lighter ${
                    currentPage >= totalPages
                      ? `border-border/50 cursor-not-allowed bg-primary-lighter/50 ${useBrandTheme ? "text-muted/50" : "text-gray-600"}`
                      : `border-border text-muted hover:text-light bg-transparent ${useBrandTheme ? "hover:border-[#0D0D0D]/30" : "hover:border-gray-500"}`
                  }`}
                  aria-disabled={currentPage >= totalPages}
                  {...(currentPage >= totalPages ? { tabIndex: -1 } : {})}
                >
                  Next
                </Link>
              </nav>
            </div>
          </div>

          {/* Mobile pagination */}
          <div className="flex flex-1 justify-between sm:hidden items-center gap-2">
            <Link
              href={currentPage > 1 ? buildPageUrl(currentPage - 1) : "#"}
              className={`inline-flex items-center justify-center h-8 px-3 text-xs font-medium rounded-md border transition-colors ${
                currentPage <= 1
                  ? `border-border/50 cursor-not-allowed bg-primary-lighter/50 ${useBrandTheme ? "text-muted/50" : "text-gray-600"}`
                  : `border-border text-muted hover:text-light bg-transparent ${useBrandTheme ? "hover:border-[#0D0D0D]/30" : "hover:border-gray-500"}`
              }`}
              aria-disabled={currentPage <= 1}
              {...(currentPage <= 1 ? { tabIndex: -1 } : {})}
            >
              Previous
            </Link>
            <div className="flex items-center text-xs text-muted">
              Page <span className="font-medium text-light mx-1">{currentPage}</span> of <span className="font-medium text-light mx-1">{totalPages}</span>
            </div>
            <Link
              href={currentPage < totalPages ? buildPageUrl(currentPage + 1) : "#"}
              className={`inline-flex items-center justify-center h-8 px-3 text-xs font-medium rounded-md border transition-colors ${
                currentPage >= totalPages
                  ? `border-border/50 cursor-not-allowed bg-primary-lighter/50 ${useBrandTheme ? "text-muted/50" : "text-gray-600"}`
                  : `border-border text-muted hover:text-light bg-transparent ${useBrandTheme ? "hover:border-[#0D0D0D]/30" : "hover:border-gray-500"}`
              }`}
              aria-disabled={currentPage >= totalPages}
              {...(currentPage >= totalPages ? { tabIndex: -1 } : {})}
            >
              Next
            </Link>
          </div>
        </div>
      )}
    </>
  )
}

export default async function CandidatesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const session = await getServerSession(authOptions)
  if (!session) {
    redirect("/login")
  }
  const userRole = (session.user as { role?: string }).role
  if (!userRole || !["ADMIN", "ASSOCIATE_PARTNER"].includes(userRole)) {
    redirect("/recruiter")
  }

  const resolvedSearchParams = await searchParams
  const pageParam = resolvedSearchParams?.page
  const nameFilter = typeof resolvedSearchParams?.name === "string" ? resolvedSearchParams.name : undefined
  const jobFilter = typeof resolvedSearchParams?.jobId === "string" ? resolvedSearchParams.jobId : undefined
  const stageFilter = typeof resolvedSearchParams?.stage === "string" ? resolvedSearchParams.stage : undefined
  const recruiterFilter =
    typeof resolvedSearchParams?.recruiterId === "string" ? resolvedSearchParams.recruiterId : undefined

  let requestedPage = 1
  if (typeof pageParam === "string") {
    const parsed = parseInt(pageParam, 10)
    if (!isNaN(parsed) && parsed > 0) {
      requestedPage = parsed
    }
  }

  const isAdmin = userRole === "ADMIN"
  const useBrandTheme = isAdmin || userRole === "ASSOCIATE_PARTNER"

  return (
    <div className="animate-fade-in max-w-7xl mx-auto">
      <PageHeader
        title="Candidates"
        description="A comprehensive list of all candidates across the system."
        icon={Users}
        action={
          <Link
            href="/candidates/new"
            className={`inline-flex items-center rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-primary hover:bg-accent-hover transition-colors ${useBrandTheme ? "" : "shadow-[0_0_15px_rgba(170,255,0,0.2)] hover:shadow-[0_0_20px_rgba(170,255,0,0.4)]"}`}
          >
            Add candidate
          </Link>
        }
      />

      <Suspense fallback={<CandidateFiltersSkeleton />}>
        <CandidateFiltersSection />
      </Suspense>

      <Suspense
        key={`${requestedPage}:${nameFilter || ""}:${jobFilter || ""}:${stageFilter || ""}:${recruiterFilter || ""}`}
        fallback={<CandidatesTableSkeleton />}
      >
        <CandidatesTableSection
          nameFilter={nameFilter}
          jobFilter={jobFilter}
          stageFilter={stageFilter}
          recruiterFilter={recruiterFilter}
          requestedPage={requestedPage}
          userRole={userRole}
        />
      </Suspense>
    </div>
  )
}
