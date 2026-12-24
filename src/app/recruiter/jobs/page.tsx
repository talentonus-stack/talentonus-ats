export const dynamic = "force-dynamic"
import { Suspense } from "react"
import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { authOptions } from "@/lib/auth"
import JobListingClient from "./JobListingClient"
import PageHeader from "@/components/PageHeader"
import { Briefcase } from "lucide-react"
import { logSectionPerf, measureDb, startPerfTimer } from "@/lib/perf"

function RecruiterJobsSkeleton() {
  return (
    <div className="grid gap-4 grid-cols-1 animate-pulse" aria-busy="true">
      {Array.from({ length: 4 }).map((_, idx) => (
        <div key={idx} className="rounded-lg bg-[#FFFFFF] border border-[#0D0D0D]/10 p-5 shadow-sm space-y-4">
          <div className="flex justify-between items-center">
            <div className="space-y-2">
              <div className="h-5 w-52 rounded bg-[#0D0D0D]/10" />
              <div className="h-3 w-32 rounded bg-[#0D0D0D]/5" />
            </div>
            <div className="h-9 w-36 rounded-md bg-[#F5F5F5]" />
          </div>
          <div className="h-10 w-full rounded bg-[#F5F5F5]" />
        </div>
      ))}
    </div>
  )
}

async function RecruiterJobsSection({ isRecruiter }: { isRecruiter: boolean }) {
  const startedAt = startPerfTimer()
  let jobs: any[] = []

  try {
    const { data: rows, dbMs, coldPool } = await measureDb(() =>
      prisma.$queryRaw<
        {
          id: string
          jobReference: string
          title: string
          department: string
          location: string
          experience: string | null
          skills: string | null
          salaryRange: string | null
          industry: string | null
          workingDays: string | null
          workingHours: string | null
          priority: string
          gender: string
          vacancies: number
          jobTiming: string
          postedDate: Date
          companyName: string | null
          companyIsConfidential: boolean | null
        }[]
      >`
        SELECT
          j."id",
          j."jobReference",
          j."title",
          j."department",
          j."location",
          j."experience",
          j."skills",
          j."salaryRange",
          j."industry",
          j."workingDays",
          j."workingHours",
          j."priority"::text AS "priority",
          j."gender"::text AS "gender",
          j."vacancies",
          j."jobTiming"::text AS "jobTiming",
          j."postedDate",
          c."name" AS "companyName",
          c."isConfidential" AS "companyIsConfidential"
        FROM "Job" j
        LEFT JOIN "Company" c ON c."id" = j."companyId"
        WHERE j."status" = 'OPEN'
        ORDER BY j."postedDate" DESC
      `
    )

    jobs = rows.map((row) => ({
      id: row.id,
      jobReference: row.jobReference,
      title: row.title,
      department: row.department,
      location: row.location,
      experience: row.experience,
      skills: row.skills,
      salaryRange: row.salaryRange,
      industry: row.industry,
      workingDays: row.workingDays,
      workingHours: row.workingHours,
      priority: row.priority,
      gender: row.gender,
      vacancies: row.vacancies,
      jobTiming: row.jobTiming,
      postedDate: new Date(row.postedDate),
      company:
        row.companyName !== null
          ? {
              name: row.companyName,
              isConfidential: Boolean(row.companyIsConfidential),
            }
          : null,
    }))

    logSectionPerf({
      route: "/recruiter/jobs",
      section: "JobsList",
      startedAt,
      coldPool,
      dbMs,
      queries: 1,
    })
  } catch (e) {
    console.error("Failed to load active jobs", e)
  }

  return <JobListingClient jobs={jobs} isRecruiter={isRecruiter} />
}

export default async function RecruiterJobsPage() {
  const session = await getServerSession(authOptions)
  const role = (session?.user as { role?: string } | undefined)?.role
  if (!session || !role || !["RECRUITER", "ASSOCIATE_PARTNER"].includes(role)) {
    redirect("/recruiter-login")
  }

  return (
    <div className="animate-fade-in max-w-7xl mx-auto">
      <PageHeader
        title="Active Job Openings"
        description="Browse current open positions to submit candidates."
        icon={Briefcase}
      />

      <Suspense fallback={<RecruiterJobsSkeleton />}>
        <RecruiterJobsSection isRecruiter={role === "RECRUITER"} />
      </Suspense>
    </div>
  )
}
