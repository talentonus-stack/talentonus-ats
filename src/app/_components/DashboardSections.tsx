import Link from "next/link"
import prisma from "@/lib/prisma"
import { timeAgo } from "@/lib/dateUtils"
import { getApplicationStatusColorClass } from "@/components/ApplicationStatusBadge"
import { logSectionPerf, measureDb, startPerfTimer } from "@/lib/perf"
import {
  Activity,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle,
  Clock,
  FileText,
  Target,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react"

const MILESTONE_FUNNEL_STAGES = new Set(["Selected", "Joined"])

export async function DashboardStatsAndFunnelSection({ isAdmin }: { isAdmin: boolean }) {
  const startedAt = startPerfTimer()
  const thirtyDaysAgo = new Date()
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

  const {
    data: [summaryRows, applicationStatusGroups],
    dbMs,
    coldPool,
  } = await measureDb(() =>
    Promise.all([
      prisma.$queryRaw<
        {
          totalJobs: bigint | number
          openPositions: bigint | number
          totalCompanies: bigint | number
          activeCompanies: bigint | number
          totalCandidates: bigint | number
          totalRecruiters: bigint | number
          activeRecruitersCount: bigint | number
        }[]
      >`
        SELECT
          (SELECT COUNT(*) FROM "Job") AS "totalJobs",
          (SELECT COUNT(*) FROM "Job" WHERE "status" = 'OPEN') AS "openPositions",
          (SELECT COUNT(*) FROM "Company") AS "totalCompanies",
          (SELECT COUNT(*) FROM "Company" WHERE "status" = 'ACTIVE') AS "activeCompanies",
          (SELECT COUNT(*) FROM "Candidate" WHERE "status" = 'ACTIVE') AS "totalCandidates",
          (SELECT COUNT(*) FROM "User" WHERE "role" = 'RECRUITER') AS "totalRecruiters",
          (
            SELECT COUNT(*)
            FROM "User" u
            WHERE u."role" = 'RECRUITER'
              AND EXISTS (
                SELECT 1
                FROM "Candidate" c
                WHERE c."recruiterId" = u."id"
                  AND c."createdAt" >= ${thirtyDaysAgo}
              )
          ) AS "activeRecruitersCount"
      `,
      prisma.$queryRaw<{ status: string; count: bigint | number }[]>`
        SELECT a."status"::text AS "status", COUNT(*) AS "count"
        FROM "Application" a
        INNER JOIN "Candidate" c ON c."id" = a."candidateId"
        WHERE c."status" = 'ACTIVE'
        GROUP BY a."status"
      `,
    ])
  )

  logSectionPerf({
    route: "/",
    section: "StatsAndFunnel",
    startedAt,
    coldPool,
    dbMs,
    queries: 2,
  })

  const summary = summaryRows[0] ?? {
    totalJobs: 0,
    openPositions: 0,
    totalCompanies: 0,
    activeCompanies: 0,
    totalCandidates: 0,
    totalRecruiters: 0,
    activeRecruitersCount: 0,
  }

  const totalJobs = Number(summary.totalJobs)
  const openPositions = Number(summary.openPositions)
  const totalCompanies = Number(summary.totalCompanies)
  const activeCompanies = Number(summary.activeCompanies)
  const totalCandidates = Number(summary.totalCandidates)
  const totalRecruiters = Number(summary.totalRecruiters)
  const activeRecruitersCount = Number(summary.activeRecruitersCount)

  const appStatusCounts: Record<string, number> = {}
  let totalApplications = 0
  for (const group of applicationStatusGroups) {
    const count = Number(group.count)
    appStatusCounts[group.status] = count
    totalApplications += count
  }

  const hiredApplications = appStatusCounts.JOINED ?? 0
  const interviewsScheduled =
    (appStatusCounts.L1_SCHEDULED ?? 0) +
    (appStatusCounts.L2_SCHEDULED ?? 0) +
    (appStatusCounts.FINAL_ROUND_SCHEDULED ?? 0)

  const row1Stats = [
    { name: "Total Companies", value: totalCompanies, icon: Building2 },
    { name: "Active Companies", value: activeCompanies, icon: CheckCircle },
    { name: "Total Recruiters", value: totalRecruiters, icon: Users },
    { name: "Active Recruiters", value: activeRecruitersCount, icon: UserCheck },
    { name: "Open Positions", value: openPositions, icon: Target },
  ]

  const row2Stats = [
    { name: "Total Jobs", value: totalJobs, icon: Briefcase },
    { name: "Total Candidates", value: totalCandidates, icon: Users },
    { name: "Total Applications", value: totalApplications, icon: FileText },
    { name: "Interviews Scheduled", value: interviewsScheduled, icon: Calendar },
    { name: "Hired Candidates", value: hiredApplications, icon: CheckCircle },
  ]

  const funnelStages = [
    { label: "Submitted", count: appStatusCounts.SUBMITTED ?? 0 },
    { label: "Screening", count: appStatusCounts.SCREENING ?? 0 },
    { label: "Shortlisted", count: appStatusCounts.SHORTLISTED ?? 0 },
    { label: "Submitted to Client", count: appStatusCounts.SUBMITTED_TO_CLIENT ?? 0 },
    { label: "L1 Schedule", count: appStatusCounts.L1_SCHEDULED ?? 0 },
    { label: "L2 Schedule", count: appStatusCounts.L2_SCHEDULED ?? 0 },
    { label: "Final Round Schedule", count: appStatusCounts.FINAL_ROUND_SCHEDULED ?? 0 },
    { label: "L1 Cleared", count: appStatusCounts.L1_CLEARED ?? 0 },
    { label: "L2 Cleared", count: appStatusCounts.L2_CLEARED ?? 0 },
    { label: "Selected", count: appStatusCounts.SELECTED ?? 0 },
    { label: "Rejected", count: appStatusCounts.REJECTED ?? 0 },
    { label: "Joined", count: appStatusCounts.JOINED ?? 0 },
    { label: "Backed Out", count: appStatusCounts.BACKED_OUT ?? 0 },
  ]

  const cardHoverClass = isAdmin ? "hover:border-[#D91035]/40" : "hover:border-[#D91035]"

  return (
    <>
      {/* 1. TOP STATISTICS ROWS */}
      <div className="space-y-3">
        {[row1Stats, row2Stats].map((statsRow, rowIndex) => (
          <div key={rowIndex} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {statsRow.map((stat) => (
              <div
                key={stat.name}
                className={`group relative overflow-hidden rounded-lg bg-[#FFFFFF] border border-[#0D0D0D]/10 p-4 ${cardHoverClass} transition-colors flex items-center justify-between gap-3 shadow-sm h-[110px]`}
              >
                <div className="flex-1 min-w-0 flex flex-col justify-center h-full">
                  <dt className="text-[11px] font-bold text-[#676767] uppercase tracking-wider mb-2 leading-tight">
                    {stat.name}
                  </dt>
                  <dd className="text-3xl font-black text-[#0D0D0D] leading-none">
                    {stat.value}
                  </dd>
                </div>
                <div className="flex items-center justify-center h-10 w-10 rounded-lg bg-[#F5F5F5] border border-[#0D0D0D]/10 group-hover:border-[#D91035]/30 transition-colors shrink-0">
                  <stat.icon className="h-5 w-5 text-[#D91035]" aria-hidden="true" />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* FULL WIDTH RECRUITMENT FUNNEL */}
      <section>
        <div className="bg-[#FFFFFF] rounded-xl border border-[#0D0D0D]/10 p-6 shadow-sm">
          <h2 className="text-sm font-bold text-[#0D0D0D] uppercase tracking-wider mb-6 flex items-center gap-2 border-b border-[#0D0D0D]/10 pb-3">
            <TrendingUp className="w-4 h-4 text-[#D91035]" />
            Recruitment Funnel
          </h2>
          <div className="flex gap-2 lg:gap-3 overflow-x-auto pb-4 hide-scrollbar">
            {funnelStages.map((stage) => {
              const isMilestone = MILESTONE_FUNNEL_STAGES.has(stage.label)
              return (
                <div key={stage.label} className="flex-1 min-w-[76px] flex flex-col items-center">
                  <div
                    className={`bg-[#F5F5F5] border rounded-xl w-full h-24 flex flex-col items-center justify-center shadow-sm ${cardHoverClass} hover:bg-[#FFFFFF] transition-all group ${
                      isMilestone
                        ? "border-[#0D0D0D]/15 border-t-2 border-t-[#D91035]"
                        : "border-[#0D0D0D]/10"
                    }`}
                  >
                    <span className="text-3xl font-black text-[#0D0D0D] leading-none">
                      {stage.count}
                    </span>
                  </div>
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider text-center mt-3 leading-tight px-1 break-words ${
                      isMilestone ? "text-[#0D0D0D]" : "text-[#676767]"
                    }`}
                  >
                    {stage.label}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </section>
    </>
  )
}

export async function DashboardPerformanceAndActivitySection({ isAdmin }: { isAdmin: boolean }) {
  const startedAt = startPerfTimer()
  const {
    data: [recruiterRows, recentApplicationRows],
    dbMs,
    coldPool,
  } = await measureDb(() =>
    Promise.all([
      prisma.$queryRaw<
        {
          id: string
          name: string | null
          email: string
          role: string
          submitted: bigint | number
          selected: bigint | number
        }[]
      >`
        SELECT
          u."id",
          u."name",
          u."email",
          u."role"::text AS "role",
          COALESCE(c_counts."submitted", 0) AS "submitted",
          COALESCE(a_counts."selected", 0) AS "selected"
        FROM "User" u
        LEFT JOIN (
          SELECT "recruiterId", COUNT(*) AS "submitted"
          FROM "Candidate"
          WHERE "status" = 'ACTIVE' AND "recruiterId" IS NOT NULL
          GROUP BY "recruiterId"
        ) c_counts ON c_counts."recruiterId" = u."id"
        LEFT JOIN (
          SELECT c."recruiterId", COUNT(*) AS "selected"
          FROM "Application" a
          INNER JOIN "Candidate" c ON c."id" = a."candidateId"
          WHERE c."status" = 'ACTIVE'
            AND c."recruiterId" IS NOT NULL
            AND a."status" IN ('SELECTED', 'JOINED')
          GROUP BY c."recruiterId"
        ) a_counts ON a_counts."recruiterId" = u."id"
        WHERE u."role" IN ('RECRUITER', 'ASSOCIATE_PARTNER')
      `,
      prisma.$queryRaw<
        {
          id: string
          status: string
          updatedAt: Date
          candidateFirstName: string
          candidateLastName: string | null
          jobTitle: string
        }[]
      >`
        SELECT
          a."id",
          a."status"::text AS "status",
          a."updatedAt",
          c."firstName" AS "candidateFirstName",
          c."lastName" AS "candidateLastName",
          j."title" AS "jobTitle"
        FROM "Application" a
        INNER JOIN "Candidate" c ON c."id" = a."candidateId"
        INNER JOIN "Job" j ON j."id" = a."jobId"
        WHERE c."status" = 'ACTIVE'
        ORDER BY a."updatedAt" DESC
        LIMIT 5
      `,
    ])
  )

  logSectionPerf({
    route: "/",
    section: "PerformanceAndActivity",
    startedAt,
    coldPool,
    dbMs,
    queries: 2,
  })

  const recruiterStats = recruiterRows.map((recruiter) => ({
    id: recruiter.id,
    name: recruiter.name || recruiter.email,
    role: recruiter.role,
    submitted: Number(recruiter.submitted),
    selected: Number(recruiter.selected),
  }))

  recruiterStats.sort((a, b) => b.submitted - a.submitted)
  const topRecruiters = recruiterStats.slice(0, 5)
  const maxSubmitted =
    topRecruiters.length > 0 && topRecruiters[0].submitted > 0 ? topRecruiters[0].submitted : 1

  const recentApplications = recentApplicationRows.map((row) => ({
    id: row.id,
    status: row.status,
    updatedAt: new Date(row.updatedAt),
    candidate: {
      firstName: row.candidateFirstName,
      lastName: row.candidateLastName,
    },
    job: {
      title: row.jobTitle,
    },
  }))

  const activityHoverClass = isAdmin ? "hover:border-[#0D0D0D]/10" : "hover:border-[#D91035]/30"

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* RECRUITER PERFORMANCE */}
      <section>
        <div className="bg-[#FFFFFF] rounded-xl border border-[#0D0D0D]/10 p-6 h-full shadow-sm">
          <h2 className="text-sm font-bold text-[#0D0D0D] uppercase tracking-wider mb-6 flex items-center gap-2 border-b border-[#0D0D0D]/10 pb-3">
            <Users className="w-4 h-4 text-[#D91035]" />
            Recruiter Performance
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[500px] divide-y divide-[#0D0D0D]/10">
              <thead>
                <tr>
                  <th className="pb-3 text-left text-[10px] font-bold text-[#676767] uppercase tracking-wider">Rank</th>
                  <th className="pb-3 px-2 text-left text-[10px] font-bold text-[#676767] uppercase tracking-wider">Name</th>
                  <th className="pb-3 px-2 text-left text-[10px] font-bold text-[#676767] uppercase tracking-wider">Role</th>
                  <th className="pb-3 px-2 text-center text-[10px] font-bold text-[#676767] uppercase tracking-wider">Submissions</th>
                  <th className="pb-3 px-2 text-center text-[10px] font-bold text-[#676767] uppercase tracking-wider">Selected</th>
                  <th className="pb-3 text-right text-[10px] font-bold text-[#676767] uppercase tracking-wider">Activity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0D0D0D]/10">
                {topRecruiters.map((recruiter, idx) => {
                  const widthPercent = (recruiter.submitted / maxSubmitted) * 100
                  const isTop = idx === 0
                  const roleLabel =
                    recruiter.role === "ASSOCIATE_PARTNER" ? "Associate Partner" : "Recruiter"
                  return (
                    <tr key={recruiter.id} className="group hover:bg-[#F5F5F5] transition-colors">
                      <td className="py-3">
                        <span
                          className={`inline-flex items-center justify-center w-5 h-5 rounded text-[10px] font-bold ${
                            isTop
                              ? "bg-[#D91035] text-[#FFFFFF]"
                              : "bg-[#F5F5F5] border border-[#0D0D0D]/15 text-[#676767]"
                          }`}
                        >
                          {idx + 1}
                        </span>
                      </td>
                      <td className="px-2 py-3 whitespace-nowrap">
                        <div className="text-sm font-semibold text-[#0D0D0D]">{recruiter.name}</div>
                      </td>
                      <td className="px-2 py-3 whitespace-nowrap text-sm text-[#676767]">{roleLabel}</td>
                      <td className="px-2 py-3 text-center whitespace-nowrap text-sm text-[#0D0D0D] font-bold">
                        {recruiter.submitted}
                      </td>
                      <td className="px-2 py-3 text-center whitespace-nowrap text-sm text-[#D91035] font-bold">
                        {recruiter.selected}
                      </td>
                      <td className="py-3 whitespace-nowrap w-1/4">
                        <div className="flex items-center justify-end">
                          <div className="w-full max-w-[60px] bg-[#F5F5F5] rounded h-1.5 overflow-hidden border border-[#0D0D0D]/10">
                            <div
                              className="bg-[#D91035] h-full rounded"
                              style={{ width: `${widthPercent}%` }}
                            ></div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )
                })}
                {topRecruiters.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-[#676767]">
                      No recruiter data available.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* LATEST APPLICATIONS ACTIVITY */}
      <section>
        <div className="bg-[#FFFFFF] rounded-xl border border-[#0D0D0D]/10 p-6 h-full shadow-sm flex flex-col">
          <h2 className="text-sm font-bold text-[#0D0D0D] uppercase tracking-wider mb-6 flex items-center justify-between border-b border-[#0D0D0D]/10 pb-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#D91035]" />
              Pipeline Activity
            </div>
            <Link href="/applications" className="text-xs font-semibold text-[#D91035] hover:underline">
              View All
            </Link>
          </h2>
          <div className="flex-1 space-y-4">
            {recentApplications.map((app) => (
              <div
                key={app.id}
                className={`flex items-start justify-between gap-4 p-3 rounded-lg hover:bg-[#F5F5F5] border border-transparent ${activityHoverClass} transition-colors`}
              >
                <div className="flex items-start gap-3">
                  <div className="mt-1.5 w-2 h-2 rounded-full bg-[#D91035] shrink-0"></div>
                  <div>
                    <p className="text-sm text-[#0D0D0D] font-semibold">
                      {app.candidate.firstName} {app.candidate.lastName || ""}
                    </p>
                    <p className="text-xs text-[#676767] mt-0.5">
                      Applied for <span className="font-medium text-[#0D0D0D]">{app.job.title}</span>
                    </p>
                    <p className="text-[10px] text-[#676767] mt-1 uppercase tracking-wider">
                      {timeAgo(app.updatedAt)}
                    </p>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase whitespace-nowrap ${getApplicationStatusColorClass(app.status)}`}
                >
                  {app.status.replace(/_/g, " ")}
                </span>
              </div>
            ))}
            {recentApplications.length === 0 && (
              <p className="text-sm text-[#676767] text-center py-8">No recent applications.</p>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}

export async function DashboardRecentCandidatesSection() {
  const startedAt = startPerfTimer()
  const {
    data: recentCandidateRows,
    dbMs,
    coldPool,
  } = await measureDb(() =>
    prisma.$queryRaw<
      {
        id: string
        firstName: string
        lastName: string | null
        experience: string | null
        createdAt: Date
        recruiterName: string | null
        jobTitle: string | null
        companyName: string | null
      }[]
    >`
      WITH recent_candidates AS (
        SELECT
          c."id",
          c."firstName",
          c."lastName",
          c."experience",
          c."createdAt",
          c."recruiterId"
        FROM "Candidate" c
        WHERE c."status" = 'ACTIVE'
        ORDER BY c."createdAt" DESC
        LIMIT 5
      )
      SELECT
        rc."id",
        rc."firstName",
        rc."lastName",
        rc."experience",
        rc."createdAt",
        u."name" AS "recruiterName",
        first_app."jobTitle" AS "jobTitle",
        first_app."companyName" AS "companyName"
      FROM recent_candidates rc
      LEFT JOIN "User" u ON u."id" = rc."recruiterId"
      LEFT JOIN LATERAL (
        SELECT
          j."title" AS "jobTitle",
          comp."name" AS "companyName"
        FROM "Application" a
        INNER JOIN "Job" j ON j."id" = a."jobId"
        LEFT JOIN "Company" comp ON comp."id" = j."companyId"
        WHERE a."candidateId" = rc."id"
        LIMIT 1
      ) first_app ON TRUE
      ORDER BY rc."createdAt" DESC
    `
  )

  logSectionPerf({
    route: "/",
    section: "RecentCandidates",
    startedAt,
    coldPool,
    dbMs,
    queries: 1,
  })

  const recentCandidates = recentCandidateRows.map((row) => ({
    id: row.id,
    firstName: row.firstName,
    lastName: row.lastName,
    experience: row.experience,
    createdAt: new Date(row.createdAt),
    recruiter: row.recruiterName !== null ? { name: row.recruiterName } : null,
    applications: row.jobTitle
      ? [
          {
            job: {
              title: row.jobTitle,
              company: row.companyName ? { name: row.companyName } : null,
            },
          },
        ]
      : [],
  }))

  return (
    <section>
      <div className="bg-[#FFFFFF] rounded-xl border border-[#0D0D0D]/10 p-6 shadow-sm">
        <h2 className="text-sm font-bold text-[#0D0D0D] uppercase tracking-wider mb-6 flex items-center justify-between border-b border-[#0D0D0D]/10 pb-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#D91035]" />
            Latest Candidates Submitted
          </div>
          <Link href="/candidates" className="text-xs font-semibold text-[#D91035] hover:underline">
            View Directory
          </Link>
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] divide-y divide-[#0D0D0D]/10 table-fixed">
            <thead>
              <tr>
                <th className="w-1/6 pb-3 text-left text-[10px] font-bold text-[#676767] uppercase tracking-wider">Candidate Name</th>
                <th className="w-1/6 pb-3 px-4 text-left text-[10px] font-bold text-[#676767] uppercase tracking-wider">Applied Position</th>
                <th className="w-1/6 pb-3 px-4 text-left text-[10px] font-bold text-[#676767] uppercase tracking-wider">Company Name</th>
                <th className="w-[10%] pb-3 px-4 text-center text-[10px] font-bold text-[#676767] uppercase tracking-wider">Experience</th>
                <th className="w-1/6 pb-3 px-4 text-left text-[10px] font-bold text-[#676767] uppercase tracking-wider">Submitted By</th>
                <th className="w-[10%] pb-3 text-right text-[10px] font-bold text-[#676767] uppercase tracking-wider">Date Added</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0D0D0D]/10">
              {recentCandidates.map((candidate) => {
                const firstApp = candidate.applications?.[0]
                const appliedJob = firstApp?.job

                return (
                  <tr key={candidate.id} className="group hover:bg-[#F5F5F5] transition-colors">
                    <td className="py-3 overflow-hidden">
                      <Link
                        href={`/candidates/${candidate.id}`}
                        className="text-sm font-semibold text-[#0D0D0D] hover:text-[#D91035] transition-colors block truncate"
                        title={`${candidate.firstName} ${candidate.lastName || ""}`}
                      >
                        {candidate.firstName} {candidate.lastName || ""}
                      </Link>
                    </td>
                    <td className="px-4 py-3 overflow-hidden text-sm text-[#0D0D0D]">
                      <div className="truncate" title={appliedJob?.title || "N/A"}>
                        {appliedJob?.title || "N/A"}
                      </div>
                    </td>
                    <td className="px-4 py-3 overflow-hidden text-sm text-[#676767]">
                      <div className="truncate" title={appliedJob?.company?.name || "N/A"}>
                        {appliedJob?.company?.name || "N/A"}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center whitespace-nowrap text-sm text-[#0D0D0D]">
                      {candidate.experience || "N/A"}
                    </td>
                    <td className="px-4 py-3 overflow-hidden text-sm text-[#676767]">
                      <div className="truncate" title={candidate.recruiter?.name || "System Admin"}>
                        {candidate.recruiter?.name || "System Admin"}
                      </div>
                    </td>
                    <td className="py-3 text-right whitespace-nowrap text-sm text-[#676767]">
                      {new Date(candidate.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                )
              })}
              {recentCandidates.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-sm text-[#676767]">
                    No candidates submitted recently.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}

export function DashboardStatsAndFunnelSkeleton() {
  return (
    <div className="space-y-8 animate-pulse" aria-busy="true">
      <div className="space-y-3">
        {[0, 1].map((rowIdx) => (
          <div key={rowIdx} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="rounded-lg bg-[#FFFFFF] border border-[#0D0D0D]/10 p-4 shadow-sm h-[110px] flex items-center justify-between gap-3"
              >
                <div className="space-y-2.5 flex-1">
                  <div className="h-3 w-24 rounded bg-[#0D0D0D]/10" />
                  <div className="h-7 w-12 rounded bg-[#D91035]/15" />
                </div>
                <div className="h-10 w-10 rounded-lg bg-[#F5F5F5]" />
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="bg-[#FFFFFF] rounded-xl border border-[#0D0D0D]/10 p-6 shadow-sm space-y-4">
        <div className="h-4 w-40 rounded bg-[#0D0D0D]/10" />
        <div className="grid grid-cols-4 sm:grid-cols-7 lg:grid-cols-13 gap-2">
          {Array.from({ length: 13 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl bg-[#F5F5F5]" />
          ))}
        </div>
      </div>
    </div>
  )
}

export function DashboardMiddleSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-pulse" aria-busy="true">
      {[0, 1].map((idx) => (
        <div key={idx} className="bg-[#FFFFFF] rounded-xl border border-[#0D0D0D]/10 p-6 shadow-sm space-y-4">
          <div className="h-4 w-44 rounded bg-[#0D0D0D]/10" />
          {Array.from({ length: 5 }).map((_, row) => (
            <div key={row} className="h-10 w-full rounded-lg bg-[#F5F5F5]" />
          ))}
        </div>
      ))}
    </div>
  )
}

export function DashboardRecentCandidatesSkeleton() {
  return (
    <div className="bg-[#FFFFFF] rounded-xl border border-[#0D0D0D]/10 p-6 shadow-sm space-y-4 animate-pulse" aria-busy="true">
      <div className="h-4 w-52 rounded bg-[#0D0D0D]/10" />
      {Array.from({ length: 5 }).map((_, row) => (
        <div key={row} className="h-10 w-full rounded-lg bg-[#F5F5F5]" />
      ))}
    </div>
  )
}
