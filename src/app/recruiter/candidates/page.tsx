import { Suspense } from "react"
import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import Link from "next/link"
import { authOptions } from "@/lib/auth"
import CandidateListingClient from "./CandidateListingClient"
import PageHeader from "@/components/PageHeader"
import { Users } from "lucide-react"
import { logSectionPerf, measureDb, startPerfTimer } from "@/lib/perf"

function RecruiterCandidatesSkeleton() {
  return (
    <div className="rounded-2xl border border-border bg-primary-lighter shadow-lg p-6 space-y-4 animate-pulse" aria-busy="true">
      <div className="h-5 w-44 rounded bg-[#0D0D0D]/10" />
      {Array.from({ length: 6 }).map((_, idx) => (
        <div key={idx} className="h-12 w-full rounded-lg bg-[#F5F5F5]" />
      ))}
    </div>
  )
}

async function RecruiterCandidatesSection({
  recruiterId,
  isRecruiter,
}: {
  recruiterId: string
  isRecruiter: boolean
}) {
  const startedAt = startPerfTimer()
  let candidates: any[] = []

  try {
    const {
      data: [rawCandidates, rawApplications, rawUpdateRequests],
      dbMs,
      coldPool,
    } = await measureDb(() =>
      Promise.all([
        prisma.candidate.findMany({
          where: { recruiterId, status: "ACTIVE" },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            createdAt: true,
            currentLocation: true,
            experience: true,
            currentSalary: true,
            expectedSalary: true,
            noticePeriod: true,
            skills: true,
            remarks: true,
            resumeUrl: true,
            resumeFileName: true,
            portfolioUrl: true,
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.$queryRaw<
          {
            id: string
            candidateId: string
            status: string
            statusChangeReason: string | null
            jobTitle: string
            expectedJoiningDate: Date | null
          }[]
        >`
          SELECT
            a."id",
            a."candidateId",
            a."status"::text AS "status",
            a."statusChangeReason",
            j."title" AS "jobTitle",
            p."expectedJoiningDate"
          FROM "Application" a
          INNER JOIN "Candidate" c ON c."id" = a."candidateId"
          INNER JOIN "Job" j ON j."id" = a."jobId"
          LEFT JOIN "Placement" p ON p."applicationId" = a."id"
          WHERE c."recruiterId" = ${recruiterId} AND c."status" = 'ACTIVE'
        `,
        prisma.$queryRaw<
          {
            id: string
            candidateId: string
            requestText: string
            priority: string
            createdAt: Date
            requestedByName: string | null
          }[]
        >`
          SELECT
            r."id",
            r."candidateId",
            r."requestText",
            r."priority"::text AS "priority",
            r."createdAt",
            u."name" AS "requestedByName"
          FROM "CandidateUpdateRequest" r
          INNER JOIN "Candidate" c ON c."id" = r."candidateId"
          LEFT JOIN "User" u ON u."id" = r."requestedById"
          WHERE c."recruiterId" = ${recruiterId}
            AND c."status" = 'ACTIVE'
            AND r."status" = 'OPEN'
          ORDER BY r."createdAt" DESC
        `,
      ])
    )

    type MappedApplication = {
      id: string
      status: string
      statusChangeReason: string | null
      job: { title: string }
      placement: { expectedJoiningDate: Date } | null
    }
    type MappedUpdateRequest = {
      id: string
      requestText: string
      priority: string
      createdAt: Date
      requestedBy: { name: string | null }
    }

    const appsByCandidate = new Map<string, MappedApplication[]>()
    for (const app of rawApplications) {
      const list = appsByCandidate.get(app.candidateId) ?? []
      list.push({
        id: app.id,
        status: app.status,
        statusChangeReason: app.statusChangeReason,
        job: { title: app.jobTitle },
        placement: app.expectedJoiningDate
          ? { expectedJoiningDate: new Date(app.expectedJoiningDate) }
          : null,
      })
      appsByCandidate.set(app.candidateId, list)
    }

    const requestsByCandidate = new Map<string, MappedUpdateRequest[]>()
    for (const req of rawUpdateRequests) {
      const list = requestsByCandidate.get(req.candidateId) ?? []
      list.push({
        id: req.id,
        requestText: req.requestText,
        priority: req.priority,
        createdAt: new Date(req.createdAt),
        requestedBy: { name: req.requestedByName },
      })
      requestsByCandidate.set(req.candidateId, list)
    }

    candidates = rawCandidates.map((c) => ({
      ...c,
      applications: appsByCandidate.get(c.id) ?? [],
      updateRequests: requestsByCandidate.get(c.id) ?? [],
    }))

    logSectionPerf({
      route: "/recruiter/candidates",
      section: "CandidatesList",
      startedAt,
      coldPool,
      dbMs,
      queries: 3,
    })
  } catch (e) {
    console.error("Failed to load recruiter candidates", e)
  }

  return <CandidateListingClient candidates={candidates} isRecruiter={isRecruiter} />
}

export default async function RecruiterCandidatesPage() {
  const session = await getServerSession(authOptions)
  const sessionUser = session?.user as { id?: string; role?: string } | undefined
  if (!session || !sessionUser?.role || !["RECRUITER", "ASSOCIATE_PARTNER"].includes(sessionUser.role)) {
    redirect("/recruiter-login")
  }

  const recruiterId = sessionUser.id || ""
  const isRecruiter = sessionUser.role === "RECRUITER"

  return (
    <div className="animate-fade-in max-w-7xl mx-auto">
      <PageHeader
        title="My Candidates"
        description="Track candidates you have submitted."
        icon={Users}
        action={
          <Link
            href="/recruiter/candidates/new"
            className={`inline-flex items-center rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors ${
              isRecruiter
                ? "bg-[#D91035] text-[#FFFFFF] hover:brightness-90"
                : "bg-accent text-primary hover:bg-accent-hover shadow-[0_0_15px_rgba(170,255,0,0.2)] hover:shadow-[0_0_20px_rgba(170,255,0,0.4)]"
            }`}
          >
            Submit Candidate
          </Link>
        }
      />
      <Suspense fallback={<RecruiterCandidatesSkeleton />}>
        <RecruiterCandidatesSection recruiterId={recruiterId} isRecruiter={isRecruiter} />
      </Suspense>
    </div>
  )
}
