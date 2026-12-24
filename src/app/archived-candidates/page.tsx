import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import Link from "next/link"
import { authOptions } from "@/lib/auth"
import ArchivedCandidatesClient from "./ArchivedCandidatesClient"

export const dynamic = "force-dynamic"

export default async function ArchivedCandidatesPage() {
  const session = await getServerSession(authOptions)
  if (!session) {
    redirect("/login")
  }
  if ((session.user as any).role !== "ADMIN") {
    redirect("/recruiter")
  }

  let candidates: any[] = []
  try {
    const rows = await prisma.$queryRaw<
      {
        id: string
        firstName: string
        lastName: string | null
        email: string
        phone: string | null
        createdAt: Date
        recruiterName: string | null
        latestJobTitle: string | null
      }[]
    >`
      SELECT
        c."id",
        c."firstName",
        c."lastName",
        c."email",
        c."phone",
        c."createdAt",
        u."name" AS "recruiterName",
        latest_app."jobTitle" AS "latestJobTitle"
      FROM "Candidate" c
      LEFT JOIN "User" u ON u."id" = c."recruiterId"
      LEFT JOIN LATERAL (
        SELECT j."title" AS "jobTitle"
        FROM "Application" a
        INNER JOIN "Job" j ON j."id" = a."jobId"
        WHERE a."candidateId" = c."id"
        ORDER BY a."createdAt" DESC
        LIMIT 1
      ) latest_app ON TRUE
      WHERE c."status" = 'ARCHIVED'
      ORDER BY c."createdAt" DESC
    `

    candidates = rows.map((row) => ({
      id: row.id,
      firstName: row.firstName,
      lastName: row.lastName,
      email: row.email,
      phone: row.phone,
      createdAt: new Date(row.createdAt),
      recruiter: row.recruiterName !== null ? { name: row.recruiterName } : null,
      applications: row.latestJobTitle ? [{ job: { title: row.latestJobTitle } }] : [],
    }))
  } catch (e) {
    console.error("Failed to load archived candidates", e)
  }

  return (
    <div className="max-w-6xl mx-auto animate-fade-in">
      <div className="flex justify-between items-center mb-8 border-b border-border pb-4">
        <div>
          <h1 className="text-3xl font-bold text-light">Archived Candidates</h1>
          <p className="text-sm text-muted mt-1">Candidates older than 90 days are moved here automatically.</p>
        </div>
        <Link href="/candidates" className="text-sm font-medium text-accent hover:text-accent-hover transition-colors">
          &larr; Back to Active Candidates
        </Link>
      </div>

      <ArchivedCandidatesClient candidates={candidates} />
    </div>
  )
}
