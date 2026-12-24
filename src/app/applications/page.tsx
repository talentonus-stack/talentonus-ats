import { Suspense } from "react"
import { authOptions } from "@/lib/auth"
import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { SAFE_USER_SUMMARY_SELECT } from "@/lib/userSelects"
import KanbanBoard from "@/components/KanbanBoard"
import Link from "next/link"
import PageHeader from "@/components/PageHeader"
import { FileText } from "lucide-react"
import { logSectionPerf, measureDb, startPerfTimer } from "@/lib/perf"

export const dynamic = "force-dynamic"

function ApplicationsKanbanSkeleton() {
  return (
    <div className="flex h-[calc(100vh-12rem)] space-x-4 overflow-x-auto pb-4 animate-pulse" aria-busy="true">
      {Array.from({ length: 4 }).map((_, idx) => (
        <div key={idx} className="w-80 flex-shrink-0 rounded-2xl bg-primary-lighter border border-border p-4 space-y-3">
          <div className="h-4 w-32 rounded bg-[#0D0D0D]/10" />
          <div className="h-24 w-full rounded-xl bg-[#F5F5F5]" />
          <div className="h-24 w-full rounded-xl bg-[#F5F5F5]" />
        </div>
      ))}
    </div>
  )
}

async function ApplicationsKanbanSection({
  isAdmin,
  useBrandTheme,
}: {
  isAdmin: boolean
  useBrandTheme: boolean
}) {
  const startedAt = startPerfTimer()
  let applications: any[] = []
  let associatePartners: { id: string; name: string | null; email: string }[] = []

  try {
    const {
      data: [fetchedApps, fetchedPartners],
      dbMs,
      coldPool,
    } = await measureDb(() =>
      Promise.all([
        prisma.$queryRaw<
          {
            id: string
            status: string
            candidateFirstName: string
            candidateLastName: string | null
            jobTitle: string
          }[]
        >`
          SELECT
            a."id",
            a."status"::text AS "status",
            c."firstName" AS "candidateFirstName",
            c."lastName" AS "candidateLastName",
            j."title" AS "jobTitle"
          FROM "Application" a
          INNER JOIN "Candidate" c ON c."id" = a."candidateId"
          INNER JOIN "Job" j ON j."id" = a."jobId"
          ORDER BY a."updatedAt" DESC
        `,
        isAdmin
          ? prisma.user.findMany({
              where: { role: "ASSOCIATE_PARTNER", status: "ACTIVE" },
              select: SAFE_USER_SUMMARY_SELECT,
              orderBy: { name: "asc" },
            })
          : Promise.resolve([]),
      ])
    )
    applications = fetchedApps.map((row) => ({
      id: row.id,
      status: row.status,
      candidate: {
        firstName: row.candidateFirstName,
        lastName: row.candidateLastName,
      },
      job: {
        title: row.jobTitle,
      },
    }))
    associatePartners = fetchedPartners

    logSectionPerf({
      route: "/applications",
      section: "KanbanBoard",
      startedAt,
      coldPool,
      dbMs,
      queries: isAdmin ? 2 : 1,
    })
  } catch (e) {
    console.error("Failed to load applications", e)
  }

  return (
    <KanbanBoard
      initialApplications={applications}
      isAdmin={isAdmin}
      useBrandTheme={useBrandTheme}
      associatePartners={associatePartners}
    />
  )
}

export default async function ApplicationsPage() {
  const session = await getServerSession(authOptions)
  const role = (session?.user as { role?: string } | undefined)?.role
  if (!session) {
    redirect("/login")
  }
  if (!role || !["ADMIN", "ASSOCIATE_PARTNER"].includes(role)) {
    redirect("/recruiter")
  }

  const isAdmin = role === "ADMIN"
  const useBrandTheme = isAdmin || role === "ASSOCIATE_PARTNER"

  return (
    <div className="animate-fade-in max-w-full mx-auto">
      <PageHeader
        title="Applications Pipeline"
        description="Drag and drop candidates across stages to manage the recruitment workflow."
        icon={FileText}
        action={
          <Link
            href="/applications/new"
            className={`inline-flex items-center rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-primary hover:bg-accent-hover transition-colors ${
              useBrandTheme ? "shadow-sm" : "shadow-[0_0_15px_rgba(170,255,0,0.2)] hover:shadow-[0_0_20px_rgba(170,255,0,0.4)]"
            }`}
          >
            Add application
          </Link>
        }
      />

      <Suspense fallback={<ApplicationsKanbanSkeleton />}>
        <ApplicationsKanbanSection isAdmin={isAdmin} useBrandTheme={useBrandTheme} />
      </Suspense>
    </div>
  )
}
