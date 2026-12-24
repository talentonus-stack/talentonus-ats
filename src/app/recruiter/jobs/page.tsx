export const dynamic = "force-dynamic"
import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { authOptions } from "@/lib/auth"
import JobListingClient from "./JobListingClient"
import PageHeader from "@/components/PageHeader"
import { Briefcase } from "lucide-react"

export default async function RecruiterJobsPage() {
  const session = await getServerSession(authOptions)
  if (!session || !["RECRUITER", "ASSOCIATE_PARTNER"].includes((session.user as any).role)) {
    redirect("/recruiter-login")
  }

  let jobs: any[] = []

  try {
    const rows = await prisma.$queryRaw<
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
        description: string | null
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
        j."description",
        j."jobTiming"::text AS "jobTiming",
        j."postedDate",
        c."name" AS "companyName",
        c."isConfidential" AS "companyIsConfidential"
      FROM "Job" j
      LEFT JOIN "Company" c ON c."id" = j."companyId"
      WHERE j."status" = 'OPEN'
      ORDER BY j."postedDate" DESC
    `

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
      description: row.description,
      jobTiming: row.jobTiming,
      postedDate: new Date(row.postedDate),
      company: row.companyName !== null
        ? {
            name: row.companyName,
            isConfidential: Boolean(row.companyIsConfidential),
          }
        : null,
    }))
  } catch (e) {
    console.error("Failed to load active jobs", e)
  }

  return (
    <div className="animate-fade-in max-w-7xl mx-auto">
      <PageHeader
        title="Active Job Openings"
        description="Browse current open positions to submit candidates."
        icon={Briefcase}
      />

      <JobListingClient jobs={jobs} isRecruiter={(session.user as { role?: string }).role === "RECRUITER"} />
    </div>
  )
}
