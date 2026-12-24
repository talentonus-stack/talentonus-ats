import { authOptions } from "@/lib/auth"
import { getServerSession } from "next-auth/next"


import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { SAFE_USER_SUMMARY_SELECT } from "@/lib/userSelects"
import KanbanBoard from "@/components/KanbanBoard"
import Link from "next/link"
import PageHeader from "@/components/PageHeader"
import { FileText } from "lucide-react"

export const dynamic = "force-dynamic"

export default async function ApplicationsPage() {
  const session = await getServerSession(authOptions)
  if (!session) {
    redirect("/login")
  }
  if (!["ADMIN", "ASSOCIATE_PARTNER"].includes((session.user as any).role)) {
    redirect("/recruiter")
  }

  const isAdmin = (session.user as any).role === "ADMIN"
  const useBrandTheme = isAdmin || (session.user as { role?: string }).role === "ASSOCIATE_PARTNER"

  let applications: any[] = []
  let associatePartners: { id: string; name: string | null; email: string }[] = []
  try {
    const [fetchedApps, fetchedPartners] = await Promise.all([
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
        : Promise.resolve([])
    ])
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
  } catch (e) {
    console.error("Failed to load applications")
  }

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

      <KanbanBoard
        initialApplications={applications}
        isAdmin={isAdmin}
        useBrandTheme={useBrandTheme}
        associatePartners={associatePartners}
      />
    </div>
  )
}
