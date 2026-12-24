import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { authOptions } from "@/lib/auth"
import { Users, Briefcase, FileText, CheckCircle, Target, Calendar, UserCheck, UserPlus, TrendingUp, Clock, Activity, Building2 } from "lucide-react"
import { timeAgo } from "@/lib/dateUtils"
import Link from "next/link"
import PageHeader from "@/components/PageHeader"
import { LayoutDashboard } from "lucide-react"
import AdminDashboardView from "./_components/AdminDashboardView"
import { getApplicationStatusColorClass } from "@/components/ApplicationStatusBadge"

export const dynamic = "force-dynamic"

export default async function DashboardPage() {
  const session = await getServerSession(authOptions)
  if (!session) {
    redirect("/login")
  }
  const role = (session.user as any).role;
  if (role === "RECRUITER") {
    redirect("/recruiter")
  }

  const thirtyDaysAgo = new Date()
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

  const [
    jobStatusGroups,
    totalCandidates,
    applicationStatusGroups,
    activeRecruitersCount,
    companyStatusGroups,
    recruitersList,
    selectedApplicationsByRecruiter,
    recentApplications,
    recentCandidates
  ] = await Promise.all([
    prisma.job.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.candidate.count({ where: { status: "ACTIVE" } }),
    prisma.application.groupBy({
      by: ["status"],
      where: { candidate: { status: "ACTIVE" } },
      _count: { _all: true },
    }),
    prisma.user.count({
      where: { role: "RECRUITER", candidates: { some: { createdAt: { gte: thirtyDaysAgo } } } },
    }),
    prisma.company.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.user.findMany({
      where: { role: { in: ["RECRUITER", "ASSOCIATE_PARTNER"] } },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        _count: {
          select: {
            candidates: {
              where: { status: "ACTIVE" },
            },
          },
        },
      },
    }),
    prisma.application.findMany({
      where: {
        status: { in: ["SELECTED", "JOINED"] },
        candidate: {
          status: "ACTIVE",
          recruiter: { role: { in: ["RECRUITER", "ASSOCIATE_PARTNER"] } },
        },
      },
      select: {
        candidate: {
          select: { recruiterId: true },
        },
      },
    }),
    prisma.application.findMany({
      take: 5,
      where: { candidate: { status: "ACTIVE" } },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        status: true,
        updatedAt: true,
        candidate: { select: { firstName: true, lastName: true } },
        job: { select: { title: true } },
      },
    }),
    prisma.candidate.findMany({
      take: 5,
      where: { status: "ACTIVE" },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        experience: true,
        createdAt: true,
        recruiter: { select: { name: true } },
        applications: {
          select: {
            job: {
              select: {
                title: true,
                company: {
                  select: { name: true },
                },
              },
            },
          },
        },
      },
    }),
  ])

  const totalRecruiters = recruitersList.filter((r) => r.role === "RECRUITER").length

  let totalJobs = 0
  let openPositions = 0
  for (const group of jobStatusGroups) {
    totalJobs += group._count._all
    if (group.status === "OPEN") openPositions = group._count._all
  }

  let totalCompanies = 0
  let activeCompanies = 0
  for (const group of companyStatusGroups) {
    totalCompanies += group._count._all
    if (group.status === "ACTIVE") activeCompanies = group._count._all
  }

  const appStatusCounts: Record<string, number> = {}
  let totalApplications = 0
  for (const group of applicationStatusGroups) {
    appStatusCounts[group.status] = group._count._all
    totalApplications += group._count._all
  }

  const hiredApplications = appStatusCounts.JOINED ?? 0
  const interviewsScheduled =
    (appStatusCounts.L1_SCHEDULED ?? 0) +
    (appStatusCounts.L2_SCHEDULED ?? 0) +
    (appStatusCounts.FINAL_ROUND_SCHEDULED ?? 0)

  const row1Stats = [
    { name: "Total Companies", value: totalCompanies, icon: Building2 },
    { name: "Active Companies", value: activeCompanies, icon: CheckCircle },
    { name: "Total Recruiters", value: totalRecruiters, icon: Users },
    { name: "Active Recruiters", value: activeRecruitersCount, icon: UserCheck },
    { name: "Open Positions", value: openPositions, icon: Target },
  ]

  const row2Stats = [
    { name: "Total Jobs", value: totalJobs, icon: Briefcase },
    { name: "Total Candidates", value: totalCandidates, icon: Users },
    { name: "Total Applications", value: totalApplications, icon: FileText },
    { name: "Interviews Scheduled", value: interviewsScheduled, icon: Calendar },
    { name: "Hired Candidates", value: hiredApplications, icon: CheckCircle },
  ]

  const firstName = session.user?.name?.split(' ')[0] || 'User'

  // Funnel Data Calculations
  const pipeline = {
    SUBMITTED: appStatusCounts.SUBMITTED ?? 0,
    SCREENING: appStatusCounts.SCREENING ?? 0,
    SHORTLISTED: appStatusCounts.SHORTLISTED ?? 0,
    SUBMITTED_TO_CLIENT: appStatusCounts.SUBMITTED_TO_CLIENT ?? 0,
    L1_SCHEDULED: appStatusCounts.L1_SCHEDULED ?? 0,
    L2_SCHEDULED: appStatusCounts.L2_SCHEDULED ?? 0,
    FINAL_ROUND_SCHEDULED: appStatusCounts.FINAL_ROUND_SCHEDULED ?? 0,
    L1_CLEARED: appStatusCounts.L1_CLEARED ?? 0,
    L2_CLEARED: appStatusCounts.L2_CLEARED ?? 0,
    SELECTED: appStatusCounts.SELECTED ?? 0,
    REJECTED: appStatusCounts.REJECTED ?? 0,
    JOINED: appStatusCounts.JOINED ?? 0,
    BACKED_OUT: appStatusCounts.BACKED_OUT ?? 0,
  }

  const funnelStages = [
    { label: "Submitted", count: pipeline.SUBMITTED },
    { label: "Screening", count: pipeline.SCREENING },
    { label: "Shortlisted", count: pipeline.SHORTLISTED },
    { label: "Submitted to Client", count: pipeline.SUBMITTED_TO_CLIENT },
    { label: "L1 Schedule", count: pipeline.L1_SCHEDULED },
    { label: "L2 Schedule", count: pipeline.L2_SCHEDULED },
    { label: "Final Round Schedule", count: pipeline.FINAL_ROUND_SCHEDULED },
    { label: "L1 Cleared", count: pipeline.L1_CLEARED },
    { label: "L2 Cleared", count: pipeline.L2_CLEARED },
    { label: "Selected", count: pipeline.SELECTED },
    { label: "Rejected", count: pipeline.REJECTED },
    { label: "Joined", count: pipeline.JOINED },
    { label: "Backed Out", count: pipeline.BACKED_OUT },
  ]

  // Recruiter Leaderboard Calculation
  const selectedByRecruiter = new Map<string, number>()
  for (const app of selectedApplicationsByRecruiter) {
    const recId = app.candidate.recruiterId
    if (recId) {
      selectedByRecruiter.set(recId, (selectedByRecruiter.get(recId) ?? 0) + 1)
    }
  }

  const recruiterStats = recruitersList.map((recruiter) => ({
    id: recruiter.id,
    name: recruiter.name || recruiter.email,
    role: recruiter.role,
    submitted: recruiter._count.candidates,
    selected: selectedByRecruiter.get(recruiter.id) ?? 0,
  }))

  // Sort by highest submitted, limit top 5
  recruiterStats.sort((a, b) => b.submitted - a.submitted)
  const topRecruiters = recruiterStats.slice(0, 5)
  const maxSubmitted = topRecruiters.length > 0 && topRecruiters[0].submitted > 0 ? topRecruiters[0].submitted : 1

  if (role === "ADMIN") {
    return (
      <AdminDashboardView
        firstName={firstName}
        row1Stats={row1Stats}
        row2Stats={row2Stats}
        funnelStages={funnelStages}
        topRecruiters={topRecruiters}
        maxSubmitted={maxSubmitted}
        recentApplications={recentApplications}
        recentCandidates={recentCandidates}
      />
    )
  }

  return (
    <div className="animate-fade-in max-w-7xl mx-auto space-y-8 pb-10">
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description="Complete overview of the recruitment pipeline and team performance."
        icon={LayoutDashboard}
      />

      {/* 1. TOP STATISTICS ROW - COMPACT LAYOUT */}
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {row1Stats.map((stat) => (
            <div
              key={stat.name}
              className="group relative overflow-hidden rounded-lg bg-[#FFFFFF] border border-[#0D0D0D]/10 p-4 hover:border-[#D91035] transition-colors flex items-center justify-between gap-3 shadow-sm h-[110px]"
            >
              <div className="flex-1 min-w-0 flex flex-col justify-center h-full">
                <dt className="text-[11px] font-bold text-[#676767] uppercase tracking-wider mb-2 leading-tight">{stat.name}</dt>
                <dd className="text-3xl font-black text-[#0D0D0D] leading-none">{stat.value}</dd>
              </div>
              <div className="flex items-center justify-center h-10 w-10 rounded-lg bg-[#F5F5F5] border border-[#0D0D0D]/10 group-hover:border-[#D91035]/30 transition-colors shrink-0">
                <stat.icon className="h-5 w-5 text-[#D91035]" aria-hidden="true" />
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {row2Stats.map((stat) => (
            <div
              key={stat.name}
              className="group relative overflow-hidden rounded-lg bg-[#FFFFFF] border border-[#0D0D0D]/10 p-4 hover:border-[#D91035] transition-colors flex items-center justify-between gap-3 shadow-sm h-[110px]"
            >
              <div className="flex-1 min-w-0 flex flex-col justify-center h-full">
                <dt className="text-[11px] font-bold text-[#676767] uppercase tracking-wider mb-2 leading-tight">{stat.name}</dt>
                <dd className="text-3xl font-black text-[#0D0D0D] leading-none">{stat.value}</dd>
              </div>
              <div className="flex items-center justify-center h-10 w-10 rounded-lg bg-[#F5F5F5] border border-[#0D0D0D]/10 group-hover:border-[#D91035]/30 transition-colors shrink-0">
                <stat.icon className="h-5 w-5 text-[#D91035]" aria-hidden="true" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* FULL WIDTH RECRUITMENT FUNNEL */}
      <section>
        <div className="bg-[#FFFFFF] rounded-xl border border-[#0D0D0D]/10 p-6 shadow-sm">
          <h2 className="text-sm font-bold text-[#0D0D0D] uppercase tracking-wider mb-6 flex items-center gap-2 border-b border-[#0D0D0D]/10 pb-3">
            <TrendingUp className="w-4 h-4 text-[#D91035]" />
            Recruitment Funnel
          </h2>
          <div className="flex gap-2 lg:gap-3 overflow-x-auto pb-4 hide-scrollbar">
            {funnelStages.map((stage) => {
              const isMilestone = stage.label === "Selected" || stage.label === "Joined";
              return (
                <div key={stage.label} className="flex-1 min-w-[76px] flex flex-col items-center">
                  <div className={`bg-[#F5F5F5] border rounded-xl w-full h-24 flex flex-col items-center justify-center shadow-sm hover:border-[#D91035] hover:bg-[#FFFFFF] transition-all group ${
                    isMilestone ? "border-[#0D0D0D]/15 border-t-2 border-t-[#D91035]" : "border-[#0D0D0D]/10"
                  }`}>
                    <span className="text-3xl font-black text-[#0D0D0D] leading-none">{stage.count}</span>
                  </div>
                  <span className={`text-[10px] font-bold uppercase tracking-wider text-center mt-3 leading-tight px-1 break-words ${
                    isMilestone ? "text-[#0D0D0D]" : "text-[#676767]"
                  }`}>
                    {stage.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2-COLUMN LAYOUT: PERFORMANCE & ACTIVITY */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* RECRUITER PERFORMANCE */}
        <section>
          <div className="bg-[#FFFFFF] rounded-xl border border-[#0D0D0D]/10 p-6 h-full shadow-sm">
            <h2 className="text-sm font-bold text-[#0D0D0D] uppercase tracking-wider mb-6 flex items-center gap-2 border-b border-[#0D0D0D]/10 pb-3">
              <Users className="w-4 h-4 text-[#D91035]" />
              Recruiter Performance
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[500px] divide-y divide-[#0D0D0D]/10">
                <thead>
                  <tr>
                    <th className="pb-3 text-left text-[10px] font-bold text-[#676767] uppercase tracking-wider">Rank</th>
                    <th className="pb-3 px-2 text-left text-[10px] font-bold text-[#676767] uppercase tracking-wider">Name</th>
                    <th className="pb-3 px-2 text-left text-[10px] font-bold text-[#676767] uppercase tracking-wider">Role</th>
                    <th className="pb-3 px-2 text-center text-[10px] font-bold text-[#676767] uppercase tracking-wider">Submissions</th>
                    <th className="pb-3 px-2 text-center text-[10px] font-bold text-[#676767] uppercase tracking-wider">Selected</th>
                    <th className="pb-3 text-right text-[10px] font-bold text-[#676767] uppercase tracking-wider">Activity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0D0D0D]/10">
                  {topRecruiters.map((recruiter, idx) => {
                    const widthPercent = (recruiter.submitted / maxSubmitted) * 100;
                    const isTop = idx === 0;
                    const roleLabel = recruiter.role === "ASSOCIATE_PARTNER" ? "Associate Partner" : "Recruiter";
                    return (
                      <tr key={recruiter.id} className="group hover:bg-[#F5F5F5] transition-colors">
                        <td className="py-3">
                          <span className={`inline-flex items-center justify-center w-5 h-5 rounded text-[10px] font-bold ${isTop ? 'bg-[#D91035] text-[#FFFFFF]' : 'bg-[#F5F5F5] border border-[#0D0D0D]/15 text-[#676767]'}`}>
                            {idx + 1}
                          </span>
                        </td>
                        <td className="px-2 py-3 whitespace-nowrap">
                          <div className="text-sm font-semibold text-[#0D0D0D]">{recruiter.name}</div>
                        </td>
                        <td className="px-2 py-3 whitespace-nowrap text-sm text-[#676767]">{roleLabel}</td>
                        <td className="px-2 py-3 text-center whitespace-nowrap text-sm text-[#0D0D0D] font-bold">{recruiter.submitted}</td>
                        <td className="px-2 py-3 text-center whitespace-nowrap text-sm text-[#D91035] font-bold">{recruiter.selected}</td>
                        <td className="py-3 whitespace-nowrap w-1/4">
                          <div className="flex items-center justify-end">
                             <div className="w-full max-w-[60px] bg-[#F5F5F5] rounded h-1.5 overflow-hidden border border-[#0D0D0D]/10">
                                <div className="bg-[#D91035] h-full rounded" style={{ width: `${widthPercent}%` }}></div>
                             </div>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                  {topRecruiters.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-sm text-[#676767]">No recruiter data available.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* LATEST APPLICATIONS ACTIVITY */}
        <section>
          <div className="bg-[#FFFFFF] rounded-xl border border-[#0D0D0D]/10 p-6 h-full shadow-sm flex flex-col">
            <h2 className="text-sm font-bold text-[#0D0D0D] uppercase tracking-wider mb-6 flex items-center justify-between border-b border-[#0D0D0D]/10 pb-3">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#D91035]" />
                Pipeline Activity
              </div>
              <Link href="/applications" className="text-xs font-semibold text-[#D91035] hover:underline">View All</Link>
            </h2>
            <div className="flex-1 space-y-4">
              {recentApplications.map((app) => (
                <div key={app.id} className="flex items-start justify-between gap-4 p-3 rounded-lg hover:bg-[#F5F5F5] border border-transparent hover:border-[#D91035]/30 transition-colors">
                  <div className="flex items-start gap-3">
                    <div className="mt-1.5 w-2 h-2 rounded-full bg-[#D91035] shrink-0"></div>
                    <div>
                      <p className="text-sm text-[#0D0D0D] font-semibold">
                        {app.candidate.firstName} {app.candidate.lastName || ''}
                      </p>
                      <p className="text-xs text-[#676767] mt-0.5">Applied for <span className="font-medium text-[#0D0D0D]">{app.job.title}</span></p>
                      <p className="text-[10px] text-[#676767] mt-1 uppercase tracking-wider">{timeAgo(app.updatedAt)}</p>
                    </div>
                  </div>
                  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase whitespace-nowrap ${getApplicationStatusColorClass(app.status)}`}>
                    {app.status.replace(/_/g, ' ')}
                  </span>
                </div>
              ))}
              {recentApplications.length === 0 && (
                <p className="text-sm text-[#676767] text-center py-8">No recent applications.</p>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* LATEST RECRUITER SUBMISSIONS TABLE */}
      <section>
        <div className="bg-[#FFFFFF] rounded-xl border border-[#0D0D0D]/10 p-6 shadow-sm">
          <h2 className="text-sm font-bold text-[#0D0D0D] uppercase tracking-wider mb-6 flex items-center justify-between border-b border-[#0D0D0D]/10 pb-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#D91035]" />
              Latest Candidates Submitted
            </div>
            <Link href="/candidates" className="text-xs font-semibold text-[#D91035] hover:underline">View Directory</Link>
          </h2>
          <div className="overflow-x-auto">
             <table className="w-full min-w-[800px] divide-y divide-[#0D0D0D]/10 table-fixed">
                <thead>
                  <tr>
                    <th className="w-1/6 pb-3 text-left text-[10px] font-bold text-[#676767] uppercase tracking-wider">Candidate Name</th>
                    <th className="w-1/6 pb-3 px-4 text-left text-[10px] font-bold text-[#676767] uppercase tracking-wider">Applied Position</th>
                    <th className="w-1/6 pb-3 px-4 text-left text-[10px] font-bold text-[#676767] uppercase tracking-wider">Company Name</th>
                    <th className="w-[10%] pb-3 px-4 text-center text-[10px] font-bold text-[#676767] uppercase tracking-wider">Experience</th>
                    <th className="w-1/6 pb-3 px-4 text-left text-[10px] font-bold text-[#676767] uppercase tracking-wider">Submitted By</th>
                    <th className="w-[10%] pb-3 text-right text-[10px] font-bold text-[#676767] uppercase tracking-wider">Date Added</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0D0D0D]/10">
                  {recentCandidates.map((candidate) => {
                    const firstApp = candidate.applications?.[0];
                    const appliedJob = firstApp?.job;

                    return (
                      <tr key={candidate.id} className="group hover:bg-[#F5F5F5] transition-colors">
                        <td className="py-3 overflow-hidden">
                          <Link href={`/candidates/${candidate.id}`} className="text-sm font-semibold text-[#0D0D0D] hover:text-[#D91035] transition-colors block truncate" title={`${candidate.firstName} ${candidate.lastName || ''}`}>
                            {candidate.firstName} {candidate.lastName || ''}
                          </Link>
                        </td>
                        <td className="px-4 py-3 overflow-hidden text-sm text-[#0D0D0D]">
                          <div className="truncate" title={appliedJob?.title || 'N/A'}>
                            {appliedJob?.title || 'N/A'}
                          </div>
                        </td>
                        <td className="px-4 py-3 overflow-hidden text-sm text-[#676767]">
                          <div className="truncate" title={appliedJob?.company?.name || 'N/A'}>
                            {appliedJob?.company?.name || 'N/A'}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap text-sm text-[#0D0D0D]">{candidate.experience || 'N/A'}</td>
                        <td className="px-4 py-3 overflow-hidden text-sm text-[#676767]">
                          <div className="truncate" title={candidate.recruiter?.name || 'System Admin'}>
                            {candidate.recruiter?.name || 'System Admin'}
                          </div>
                        </td>
                        <td className="py-3 text-right whitespace-nowrap text-sm text-[#676767]">{new Date(candidate.createdAt).toLocaleDateString()}</td>
                      </tr>
                    );
                  })}
                  {recentCandidates.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-sm text-[#676767]">No candidates submitted recently.</td>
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
