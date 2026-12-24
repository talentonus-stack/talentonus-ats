export const dynamic = "force-dynamic"
import { Suspense } from "react"
import { Prisma } from "@prisma/client"
import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import Link from "next/link"
import { authOptions } from "@/lib/auth"
import JobListingClient from "./JobListingClient"
import PageHeader from "@/components/PageHeader"
import { Briefcase } from "lucide-react"
import { logSectionPerf, measureDb, startPerfTimer } from "@/lib/perf"

function JobsTableSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-primary-lighter shadow-lg p-6 space-y-4 animate-pulse" aria-busy="true">
      <div className="h-5 w-44 rounded bg-[#0D0D0D]/10" />
      {Array.from({ length: 6 }).map((_, idx) => (
        <div key={idx} className="h-12 w-full rounded-lg bg-[#F5F5F5]" />
      ))}
    </div>
  )
}

async function JobsTableSection({
  q,
  status,
  priority,
  location,
  isAdmin,
  useBrandTheme,
}: {
  q?: string
  status?: string
  priority?: string
  location?: string
  isAdmin: boolean
  useBrandTheme: boolean
}) {
  const startedAt = startPerfTimer()
  let jobs: any[] = []

  const titleFilterSql = q ? Prisma.sql`AND j."title" ILIKE ${`%${q}%`}` : Prisma.empty
  const statusFilterSql = status ? Prisma.sql`AND j."status" = ${status}::"JobStatus"` : Prisma.empty
  const priorityFilterSql = priority ? Prisma.sql`AND j."priority" = ${priority}::"JobPriority"` : Prisma.empty
  const locationFilterSql = location ? Prisma.sql`AND j."location" ILIKE ${`%${location}%`}` : Prisma.empty

  try {
    const { data: rows, dbMs, coldPool } = await measureDb(() =>
      prisma.$queryRaw<
        {
          id: string
          title: string
          jobReference: string
          experience: string | null
          location: string
          priority: string
          status: string
          postedDate: Date
          companyName: string | null
          submittedCount: bigint | number
          screeningCount: bigint | number
          interviewsCount: bigint | number
          selectedCount: bigint | number
          rejectedCount: bigint | number
          joinedCount: bigint | number
        }[]
      >`
        SELECT
          j."id",
          j."title",
          j."jobReference",
          j."experience",
          j."location",
          j."priority"::text AS "priority",
          j."status"::text AS "status",
          j."postedDate",
          c."name" AS "companyName",
          COUNT(a."id") FILTER (WHERE a."status" = 'SUBMITTED') AS "submittedCount",
          COUNT(a."id") FILTER (WHERE a."status" IN ('SCREENING', 'SHORTLISTED', 'SUBMITTED_TO_CLIENT')) AS "screeningCount",
          COUNT(a."id") FILTER (WHERE a."status" IN ('L1_SCHEDULED', 'L1_CLEARED', 'L2_SCHEDULED', 'L2_CLEARED', 'FINAL_ROUND_SCHEDULED')) AS "interviewsCount",
          COUNT(a."id") FILTER (WHERE a."status" = 'SELECTED') AS "selectedCount",
          COUNT(a."id") FILTER (WHERE a."status" = 'REJECTED') AS "rejectedCount",
          COUNT(a."id") FILTER (WHERE a."status" = 'JOINED') AS "joinedCount"
        FROM "Job" j
        LEFT JOIN "Company" c ON c."id" = j."companyId"
        LEFT JOIN "Application" a ON a."jobId" = j."id"
        WHERE 1=1
          ${titleFilterSql}
          ${statusFilterSql}
          ${priorityFilterSql}
          ${locationFilterSql}
        GROUP BY j."id", c."name"
        ORDER BY j."postedDate" DESC
      `
    )

    jobs = rows.map((row) => ({
      id: row.id,
      title: row.title,
      jobReference: row.jobReference,
      experience: row.experience,
      location: row.location,
      priority: row.priority,
      status: row.status,
      postedDate: new Date(row.postedDate),
      company: row.companyName ? { name: row.companyName } : null,
      stats: {
        submitted: Number(row.submittedCount),
        screening: Number(row.screeningCount),
        interviews: Number(row.interviewsCount),
        selected: Number(row.selectedCount),
        rejected: Number(row.rejectedCount),
        joined: Number(row.joinedCount),
      },
    }))

    logSectionPerf({
      route: "/jobs",
      section: "JobsTable",
      startedAt,
      coldPool,
      dbMs,
      queries: 1,
    })
  } catch (e) {
    console.error("Failed to load jobs", e)
  }

  return <JobListingClient initialJobs={jobs} isAdmin={isAdmin} useBrandTheme={useBrandTheme} />
}

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; priority?: string; location?: string }>
}) {
  const session = await getServerSession(authOptions)
  if (!session) {
    redirect("/login")
  }
  const role = (session.user as { role?: string }).role
  if (!role || !["ADMIN", "ASSOCIATE_PARTNER"].includes(role)) {
    redirect("/recruiter")
  }

  const { q, status, priority, location } = await searchParams
  const isAdmin = role === "ADMIN"
  const useBrandTheme = isAdmin || role === "ASSOCIATE_PARTNER"

  return (
    <div className="animate-fade-in max-w-7xl mx-auto">
      <PageHeader
        title="Job Listings"
        description="Manage all recruitment positions and their statuses."
        icon={Briefcase}
        action={
          isAdmin ? (
            <Link
              href="/jobs/new"
              className="inline-flex items-center rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-primary hover:bg-accent-hover transition-colors"
            >
              Create New Job
            </Link>
          ) : undefined
        }
      />

      <div className="mb-8 rounded-2xl bg-primary-lighter border border-border p-5">
        <form className="grid grid-cols-1 gap-4 sm:grid-cols-4" method="GET" action="/jobs">
          <div>
            <label className="block text-xs font-medium text-muted uppercase tracking-wider mb-2">Search Title</label>
            <input type="text" name="q" defaultValue={q || ""} placeholder="Software Engineer..." className="block w-full rounded-lg bg-primary border border-border px-3 py-2 text-sm text-light placeholder-muted focus:border-accent focus:ring-1 focus:ring-accent transition-colors" />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted uppercase tracking-wider mb-2">Status</label>
            <select name="status" defaultValue={status || ""} className="block w-full rounded-lg bg-primary border border-border px-3 py-2 text-sm text-light focus:border-accent focus:ring-1 focus:ring-accent transition-colors">
              <option value="">All Statuses</option>
              <option value="OPEN">Open</option>
              <option value="ON_HOLD">On Hold</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted uppercase tracking-wider mb-2">Priority</label>
            <select name="priority" defaultValue={priority || ""} className="block w-full rounded-lg bg-primary border border-border px-3 py-2 text-sm text-light focus:border-accent focus:ring-1 focus:ring-accent transition-colors">
              <option value="">All Priorities</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <label className="block text-xs font-medium text-muted uppercase tracking-wider mb-2">Location</label>
              <input type="text" name="location" defaultValue={location || ""} placeholder="Remote, NY..." className="block w-full rounded-lg bg-primary border border-border px-3 py-2 text-sm text-light placeholder-muted focus:border-accent focus:ring-1 focus:ring-accent transition-colors" />
            </div>
            <button type="submit" className="rounded-lg bg-primary border border-border px-5 py-2 text-sm font-medium text-light hover:border-accent hover:text-accent transition-all duration-200">
              Filter
            </button>
          </div>
        </form>
      </div>

      <Suspense key={`${q || ""}:${status || ""}:${priority || ""}:${location || ""}`} fallback={<JobsTableSkeleton />}>
        <JobsTableSection
          q={q}
          status={status}
          priority={priority}
          location={location}
          isAdmin={isAdmin}
          useBrandTheme={useBrandTheme}
        />
      </Suspense>
    </div>
  )
}
