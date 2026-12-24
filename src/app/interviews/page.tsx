import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { authOptions } from "@/lib/auth"
import AdminInterviewsClient from "./AdminInterviewsClient"

export default async function InterviewsPage() {
  const session = await getServerSession(authOptions)
  if (!session || !["ADMIN", "ASSOCIATE_PARTNER"].includes((session.user as any).role)) {
    redirect("/login")
  }

  let interviews: any[] = []
  try {
    const rows = await prisma.$queryRaw<
      {
        id: string
        round: string
        mode: string
        interviewDate: Date
        status: string
        candidateFirstName: string
        candidateLastName: string | null
        jobTitle: string
        recruiterName: string | null
      }[]
    >`
      SELECT
        i."id",
        i."round"::text AS "round",
        i."mode"::text AS "mode",
        i."interviewDate",
        i."status"::text AS "status",
        c."firstName" AS "candidateFirstName",
        c."lastName" AS "candidateLastName",
        j."title" AS "jobTitle",
        u."name" AS "recruiterName"
      FROM "Interview" i
      INNER JOIN "Candidate" c ON c."id" = i."candidateId"
      INNER JOIN "Job" j ON j."id" = i."jobId"
      LEFT JOIN "User" u ON u."id" = i."recruiterId"
      ORDER BY i."createdAt" DESC
    `

    interviews = rows.map((row) => ({
      id: row.id,
      round: row.round,
      mode: row.mode,
      interviewDate: new Date(row.interviewDate),
      status: row.status,
      candidate: {
        firstName: row.candidateFirstName,
        lastName: row.candidateLastName,
      },
      job: {
        title: row.jobTitle,
      },
      recruiter: row.recruiterName !== null ? { name: row.recruiterName } : null,
    }))
  } catch (e) {
    console.error("Failed to load interviews", e)
  }

  const isAdmin = (session.user as any).role === "ADMIN"
  const useBrandTheme = isAdmin || (session.user as { role?: string }).role === "ASSOCIATE_PARTNER"

  return <AdminInterviewsClient initialInterviews={interviews} isAdmin={isAdmin} useBrandTheme={useBrandTheme} />
}
