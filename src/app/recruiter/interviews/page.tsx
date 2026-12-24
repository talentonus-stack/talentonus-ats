import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { authOptions } from "@/lib/auth"
import RecruiterInterviewsClient from "./RecruiterInterviewsClient"

export default async function RecruiterInterviewsPage() {
  const session = await getServerSession(authOptions)
  if (!session || !["RECRUITER", "ASSOCIATE_PARTNER"].includes((session.user as any).role)) {
    redirect("/recruiter-login")
  }

  const recruiterId = (session.user as any).id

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
        j."title" AS "jobTitle"
      FROM "Interview" i
      INNER JOIN "Candidate" c ON c."id" = i."candidateId"
      INNER JOIN "Job" j ON j."id" = i."jobId"
      WHERE i."recruiterId" = ${recruiterId}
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
    }))
  } catch (e) {
    console.error("Failed to load recruiter interviews", e)
  }

  return <RecruiterInterviewsClient initialInterviews={interviews} isRecruiter={(session.user as { role?: string }).role === "RECRUITER"} />
}
