import { Suspense } from "react"
import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { authOptions } from "@/lib/auth"
import {
  Users,
  Calendar,
  CheckCircle,
  XCircle,
  Percent,
  AlertCircle,
  Briefcase,
  MessagesSquare,
  FileText,
  Zap,
  LayoutDashboard,
} from "lucide-react"
import PageHeader from "@/components/PageHeader"
import { logSectionPerf, measureDb, startPerfTimer } from "@/lib/perf"

async function RecruiterMetricsAndActionSection({ recruiterId }: { recruiterId: string }) {
  const startedAt = startPerfTimer()
  const {
    data: [applicationStatusGroups, totalOpenJobs, updateRequestsPending],
    dbMs,
    coldPool,
  } = await measureDb(() =>
    Promise.all([
      prisma.$queryRaw<{ status: string; count: bigint | number }[]>`
        SELECT a."status"::text AS "status", COUNT(*) AS "count"
        FROM "Application" a
        INNER JOIN "Candidate" c ON c."id" = a."candidateId"
        WHERE c."recruiterId" = ${recruiterId}
        GROUP BY a."status"
      `,
      prisma.job.count({
        where: { status: "OPEN" },
      }),
      prisma.candidateUpdateRequest.count({
        where: { recruiterId, status: "OPEN" },
      }),
    ])
  )

  logSectionPerf({
    route: "/recruiter",
    section: "MetricsAndAction",
    startedAt,
    coldPool,
    dbMs,
    queries: 3,
  })

  const counts: Record<string, number> = {}
  let totalSubmitted = 0
  for (const row of applicationStatusGroups) {
    const count = Number(row.count)
    counts[row.status] = count
    totalSubmitted += count
  }

  const getCount = (status: string) => counts[status] ?? 0
  const interviewScheduled =
    getCount("L1_SCHEDULED") + getCount("L2_SCHEDULED") + getCount("FINAL_ROUND_SCHEDULED")
  const selected = getCount("SELECTED") + getCount("JOINED")
  const rejected = getCount("REJECTED")
  const joined = getCount("JOINED")
  const selectionRatio = totalSubmitted > 0 ? Math.round((selected / totalSubmitted) * 100) : 0

  const performanceStats = [
    { name: "Total Open Jobs", value: totalOpenJobs, icon: Briefcase },
    { name: "Total Submitted", value: totalSubmitted, icon: Users },
    { name: "Interviews", value: interviewScheduled, icon: Calendar },
    { name: "Selected", value: selected, icon: CheckCircle },
    { name: "Rejected", value: rejected, icon: XCircle },
    { name: "Selection Ratio", value: `${selectionRatio}%`, icon: Percent },
  ]

  const pipeline = {
    SUBMITTED: totalSubmitted,
    SCREENING: totalSubmitted - rejected,
    INTERVIEW:
      interviewScheduled +
      getCount("L1_CLEARED") +
      getCount("L2_CLEARED") +
      selected,
    SELECTED: selected,
    JOINED: joined,
  }

  const funnelStages = [
    { label: "Submitted", count: pipeline.SUBMITTED },
    { label: "Screening", count: pipeline.SCREENING },
    { label: "Interview", count: pipeline.INTERVIEW },
    { label: "Selected", count: pipeline.SELECTED },
    { label: "Joined", count: pipeline.JOINED },
  ]
  const maxFunnel = pipeline.SUBMITTED > 0 ? pipeline.SUBMITTED : 1

  const interviewFeedbackPending = interviewScheduled
  const candidateFollowUpsPending =
    getCount("SCREENING") +
    getCount("SHORTLISTED") +
    getCount("SUBMITTED_TO_CLIENT") +
    getCount("L1_CLEARED") +
    getCount("L2_CLEARED")
  const newApplicationsReceived = getCount("SUBMITTED")
  const offerAcceptancePending = getCount("SELECTED")

  return (
    <>
      {/* 1. My Performance (Top Row) */}
      <section>
        <h2 className="text-lg font-semibold text-light mb-4">My Performance</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          {performanceStats.map((stat) => (
            <div
              key={stat.name}
              className="group relative overflow-hidden rounded-2xl bg-primary-lighter border border-border p-5 hover:border-accent transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
            >
              <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-accent/5 group-hover:bg-accent/10 transition-colors duration-300 blur-xl pointer-events-none"></div>

              <div className="flex items-center justify-between mb-3 relative z-10">
                <div className="flex items-center justify-center h-10 w-10 rounded-xl bg-primary border border-border group-hover:border-accent/30 transition-colors">
                  <stat.icon className="h-4 w-4 text-accent" aria-hidden="true" />
                </div>
              </div>

              <div className="relative z-10">
                <dt className="text-xs font-medium text-muted uppercase tracking-wider">{stat.name}</dt>
                <dd className="mt-1 flex items-baseline">
                  <div className="text-2xl font-bold text-light">{stat.value}</div>
                </dd>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Middle Row: Recruitment Funnel & Action Center */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recruitment Funnel */}
        <section>
          <div className="bg-primary-lighter rounded-2xl border border-border p-6 h-full shadow-lg">
            <h2 className="text-lg font-semibold text-light mb-6 flex items-center gap-2">
              <Zap className="w-5 h-5 text-accent" />
              Recruitment Funnel
            </h2>
            <div className="space-y-5">
              {funnelStages.map((stage) => {
                const widthPercent = maxFunnel > 0 ? (stage.count / maxFunnel) * 100 : 0
                const conversion = maxFunnel > 0 ? Math.round((stage.count / maxFunnel) * 100) : 0
                const isMilestoneStage = stage.label === "Selected" || stage.label === "Joined"
                return (
                  <div key={stage.label} className="relative">
                    <div className="flex justify-between items-end mb-1">
                      <span className="text-xs font-bold text-light uppercase tracking-wider">{stage.label}</span>
                      <span className="text-xs font-medium text-muted">{stage.count} ({conversion}%)</span>
                    </div>
                    <div className="w-full h-3 bg-primary rounded-full overflow-hidden border border-border">
                      <div
                        className={`h-full rounded-full transition-all duration-1000 ease-out relative ${isMilestoneStage ? "bg-[#D91035]" : "bg-[#0D0D0D]/80"}`}
                        style={{ width: `${widthPercent}%` }}
                      ></div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* Action Center */}
        <section>
          <div className="bg-primary-lighter rounded-2xl border border-border p-6 h-full shadow-lg">
            <h2 className="text-lg font-semibold text-light mb-6 flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-accent" />
              Action Center
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-primary border border-border rounded-xl p-4 flex flex-col justify-center items-center text-center hover:bg-[#FFFFFF] hover:border-[#D91035]/40 transition-colors duration-200">
                <MessagesSquare className="w-6 h-6 text-[#D91035] mb-2" />
                <span className="text-2xl font-black text-light">{interviewFeedbackPending}</span>
                <span className="text-[10px] uppercase font-bold text-muted mt-1">Interview Feedback Pending</span>
              </div>
              <div className="bg-primary border border-border rounded-xl p-4 flex flex-col justify-center items-center text-center hover:bg-[#FFFFFF] hover:border-[#0D0D0D]/30 transition-colors duration-200">
                <Users className="w-6 h-6 text-[#0D0D0D] mb-2" />
                <span className="text-2xl font-black text-light">{candidateFollowUpsPending}</span>
                <span className="text-[10px] uppercase font-bold text-muted mt-1">Candidate Follow-ups Pending</span>
              </div>
              <div className="bg-primary border border-border rounded-xl p-4 flex flex-col justify-center items-center text-center hover:bg-[#FFFFFF] hover:border-[#D91035]/40 transition-colors duration-200">
                <FileText className="w-6 h-6 text-[#D91035] mb-2" />
                <span className="text-2xl font-black text-light">{newApplicationsReceived}</span>
                <span className="text-[10px] uppercase font-bold text-muted mt-1">New Applications Received</span>
              </div>
              <div className="bg-primary border border-border rounded-xl p-4 flex flex-col justify-center items-center text-center hover:bg-[#FFFFFF] hover:border-[#0D0D0D]/30 transition-colors duration-200">
                <CheckCircle className="w-6 h-6 text-[#0D0D0D] mb-2" />
                <span className="text-2xl font-black text-light">{offerAcceptancePending}</span>
                <span className="text-[10px] uppercase font-bold text-muted mt-1">Offer Acceptance Pending</span>
              </div>
              <div className="col-span-2 bg-primary border border-border rounded-xl p-4 flex flex-col justify-center items-center text-center hover:bg-[#FFFFFF] hover:border-[#D91035]/40 transition-colors duration-200">
                <AlertCircle className="w-6 h-6 text-[#D91035] mb-2" />
                <span className="text-2xl font-black text-light">{updateRequestsPending}</span>
                <span className="text-[10px] uppercase font-bold text-muted mt-1">Candidate Updates Required</span>
              </div>
            </div>
          </div>
        </section>
      </div>
    </>
  )
}

async function RecruiterTasksAndJobsSection({ recruiterId }: { recruiterId: string }) {
  const startedAt = startPerfTimer()
  const {
    data: [priorityTaskRows, assignedJobRows],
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
        WHERE c."recruiterId" = ${recruiterId}
          AND a."status" IN (
            'SCREENING',
            'SHORTLISTED',
            'SUBMITTED_TO_CLIENT',
            'L1_SCHEDULED',
            'L2_SCHEDULED',
            'FINAL_ROUND_SCHEDULED',
            'SELECTED'
          )
        ORDER BY a."updatedAt" DESC
        LIMIT 6
      `,
      prisma.$queryRaw<
        {
          id: string
          title: string
          vacancies: number
          companyName: string | null
          companyIsConfidential: boolean | null
          submitted: bigint | number
          latestUpdatedAt: Date
        }[]
      >`
        SELECT
          j."id",
          j."title",
          j."vacancies",
          comp."name" AS "companyName",
          comp."isConfidential" AS "companyIsConfidential",
          COUNT(a."id") AS "submitted",
          MAX(a."updatedAt") AS "latestUpdatedAt"
        FROM "Application" a
        INNER JOIN "Candidate" c ON c."id" = a."candidateId"
        INNER JOIN "Job" j ON j."id" = a."jobId"
        LEFT JOIN "Company" comp ON comp."id" = j."companyId"
        WHERE c."recruiterId" = ${recruiterId}
        GROUP BY j."id", j."title", j."vacancies", comp."name", comp."isConfidential"
        ORDER BY "latestUpdatedAt" DESC
      `,
    ])
  )

  logSectionPerf({
    route: "/recruiter",
    section: "TasksAndJobs",
    startedAt,
    coldPool,
    dbMs,
    queries: 2,
  })

  const priorityTasks = priorityTaskRows.map((app) => {
    let action = "Check screening status"
    let priority = "LOW"

    if (
      app.status === "L1_SCHEDULED" ||
      app.status === "L2_SCHEDULED" ||
      app.status === "FINAL_ROUND_SCHEDULED"
    ) {
      action = "Get interview feedback"
      priority = "HIGH"
    } else if (app.status === "SELECTED") {
      action = "Follow up on offer acceptance"
      priority = "HIGH"
    } else if (
      app.status === "SCREENING" ||
      app.status === "SHORTLISTED" ||
      app.status === "SUBMITTED_TO_CLIENT"
    ) {
      action = "Follow up with client on progress"
      priority = "MEDIUM"
    }

    return {
      id: app.id,
      candidate: `${app.candidateFirstName} ${app.candidateLastName || ""}`,
      job: app.jobTitle,
      action,
      priority,
    }
  })

  const assignedJobs = assignedJobRows.map((row) => ({
    id: row.id,
    title: row.title,
    companyName: row.companyIsConfidential
      ? "Confidential Client"
      : row.companyName || "Unknown Company",
    openPositions: row.vacancies || 1,
    submitted: Number(row.submitted),
  }))

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Priority Tasks */}
      <section>
        <div className="bg-primary-lighter rounded-2xl border border-border shadow-lg overflow-hidden h-full">
          <div className="p-6 border-b border-border">
            <h2 className="text-lg font-semibold text-light flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-accent" />
              Priority Tasks
            </h2>
          </div>
          <div className="p-6 space-y-3">
            {priorityTasks.map((task) => (
              <div key={task.id} className="bg-primary border border-border rounded-xl p-4 flex items-start justify-between gap-4 hover:bg-[#FFFFFF] hover:border-accent/30 transition-colors duration-200">
                <div>
                  <h4 className="text-sm font-bold text-light">{task.candidate}</h4>
                  <p className="text-xs text-muted mt-0.5">{task.job}</p>
                  <p className="text-sm text-light mt-2">{task.action}</p>
                </div>
                <span className={`shrink-0 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase border ${
                  task.priority === "HIGH"
                    ? "bg-[#D91035]/10 text-[#D91035] border-[#D91035]/25"
                    : task.priority === "MEDIUM"
                      ? "bg-[#0D0D0D]/5 text-[#0D0D0D] border-[#0D0D0D]/20"
                      : "bg-[#F5F5F5] text-[#676767] border-[#0D0D0D]/15"
                }`}>
                  {task.priority}
                </span>
              </div>
            ))}
            {priorityTasks.length === 0 && (
              <div className="text-center py-8">
                <p className="text-sm text-muted">No pending tasks.</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Assigned Jobs */}
      <section>
        <div className="bg-primary-lighter rounded-2xl border border-border shadow-lg overflow-hidden h-full">
          <div className="p-6 border-b border-border">
            <h2 className="text-lg font-semibold text-light flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-accent" />
              Assigned Jobs
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border">
              <thead className="bg-primary-lighter">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-muted uppercase tracking-wider">Job Title</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-muted uppercase tracking-wider">Company</th>
                  <th className="px-6 py-3 text-center text-xs font-semibold text-muted uppercase tracking-wider">Openings</th>
                  <th className="px-6 py-3 text-center text-xs font-semibold text-muted uppercase tracking-wider">Submitted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50 bg-[#FFFFFF]">
                {assignedJobs.map((job) => (
                  <tr key={job.id} className="hover:bg-primary/50 transition-colors">
                    <td className="whitespace-nowrap px-6 py-4">
                      <div className="text-sm font-bold text-light">{job.title}</div>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-muted">{job.companyName}</td>
                    <td className="whitespace-nowrap px-6 py-4 text-center text-sm font-medium text-light">{job.openPositions}</td>
                    <td className="whitespace-nowrap px-6 py-4 text-center text-sm font-bold text-accent">{job.submitted}</td>
                  </tr>
                ))}
                {assignedJobs.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-6 py-8 text-center text-sm text-muted">No assigned jobs yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  )
}

function RecruiterTopSkeleton() {
  return (
    <div className="space-y-10 animate-pulse" aria-busy="true">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="rounded-2xl bg-[#FFFFFF] border border-[#0D0D0D]/10 p-5 shadow-sm space-y-3">
            <div className="h-8 w-8 rounded-xl bg-[#F5F5F5]" />
            <div className="h-6 w-14 rounded bg-[#D91035]/15" />
            <div className="h-3 w-20 rounded bg-[#0D0D0D]/10" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[0, 1].map((idx) => (
          <div key={idx} className="rounded-2xl bg-[#FFFFFF] border border-[#0D0D0D]/10 p-6 shadow-sm space-y-4">
            <div className="h-5 w-40 rounded bg-[#0D0D0D]/10" />
            <div className="h-40 w-full rounded-xl bg-[#F5F5F5]" />
          </div>
        ))}
      </div>
    </div>
  )
}

function RecruiterBottomSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-pulse" aria-busy="true">
      {[0, 1].map((idx) => (
        <div key={idx} className="rounded-2xl bg-[#FFFFFF] border border-[#0D0D0D]/10 p-6 shadow-sm space-y-4">
          <div className="h-5 w-40 rounded bg-[#0D0D0D]/10" />
          {Array.from({ length: 4 }).map((_, row) => (
            <div key={row} className="h-12 w-full rounded-xl bg-[#F5F5F5]" />
          ))}
        </div>
      ))}
    </div>
  )
}

export default async function RecruiterDashboardPage() {
  const session = await getServerSession(authOptions)
  const sessionUser = session?.user as { id?: string; role?: string; name?: string | null } | undefined
  if (!session || !sessionUser?.role || !["RECRUITER", "ASSOCIATE_PARTNER"].includes(sessionUser.role)) {
    redirect("/recruiter-login")
  }

  if (sessionUser.role === "ASSOCIATE_PARTNER") {
    redirect("/")
  }

  const recruiterId = sessionUser.id || ""
  const firstName = sessionUser.name?.split(" ")[0] || "User"

  return (
    <div className="animate-fade-in max-w-7xl mx-auto space-y-10 pb-12">
      {/* Header */}
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description="Overview of your recruitment performance and pipeline."
        icon={LayoutDashboard}
      />

      <Suspense fallback={<RecruiterTopSkeleton />}>
        <RecruiterMetricsAndActionSection recruiterId={recruiterId} />
      </Suspense>

      <Suspense fallback={<RecruiterBottomSkeleton />}>
        <RecruiterTasksAndJobsSection recruiterId={recruiterId} />
      </Suspense>
    </div>
  )
}
