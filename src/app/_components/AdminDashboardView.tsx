import Link from "next/link"
import { Activity, Clock, LayoutDashboard, LucideIcon, TrendingUp, Users } from "lucide-react"
import { timeAgo } from "@/lib/dateUtils"

export interface AdminStatItem {
  name: string
  value: number
  icon: LucideIcon
}

interface AdminDashboardViewProps {
  firstName: string
  row1Stats: AdminStatItem[]
  row2Stats: AdminStatItem[]
  funnelStages: { label: string; count: number }[]
  topRecruiters: {
    id: string
    name: string
    role: string
    submitted: number
    selected: number
  }[]
  maxSubmitted: number
  recentApplications: {
    id: string
    status: string
    updatedAt: Date
    candidate: { firstName: string; lastName: string | null }
    job: { title: string }
  }[]
  recentCandidates: {
    id: string
    firstName: string
    lastName: string | null
    experience: string | null
    createdAt: Date
    recruiter: { name: string | null } | null
    applications: { job: { title: string; company: { name: string } | null } }[]
  }[]
}

const MILESTONE_FUNNEL_STAGES = new Set(["Selected", "Joined"])

export default function AdminDashboardView({
  firstName,
  row1Stats,
  row2Stats,
  funnelStages,
  topRecruiters,
  maxSubmitted,
  recentApplications,
  recentCandidates,
}: AdminDashboardViewProps) {
  return (
    <div className="-m-8 min-h-[calc(100%+4rem)] bg-[#F5F5F5] p-8 text-[#0D0D0D]">
      <div className="animate-fade-in max-w-7xl mx-auto space-y-8 pb-10">
        {/* Admin Dashboard Header */}
        <div className="sm:flex sm:items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-[#0D0D0D] flex items-center gap-3">
              <LayoutDashboard className="w-8 h-8 text-[#D91035]" />
              Welcome back, {firstName}
            </h1>
            <p className="mt-2 text-sm text-[#676767]">
              Complete overview of the recruitment pipeline and team performance.
            </p>
          </div>
        </div>

        {/* 1. TOP STATISTICS ROWS */}
        <div className="space-y-3">
          {[row1Stats, row2Stats].map((statsRow, rowIndex) => (
            <div key={rowIndex} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {statsRow.map((stat) => (
                <div
                  key={stat.name}
                  className="group relative overflow-hidden rounded-lg bg-[#FFFFFF] border border-[#0D0D0D]/10 p-4 hover:border-[#D91035]/40 transition-colors flex items-center justify-between gap-3 shadow-sm h-[110px]"
                >
                  <div className="flex-1 min-w-0 flex flex-col justify-center h-full">
                    <dt className="text-[11px] font-bold text-[#676767] uppercase tracking-wider mb-2 leading-tight">
                      {stat.name}
                    </dt>
                    <dd className="text-3xl font-black text-[#0D0D0D] leading-none">
                      {stat.value}
                    </dd>
                  </div>
                  <div className="flex items-center justify-center h-10 w-10 rounded-lg bg-[#F5F5F5] border border-[#0D0D0D]/10 group-hover:border-[#D91035]/30 transition-colors shrink-0">
                    <stat.icon className="h-5 w-5 text-[#D91035]" aria-hidden="true" />
                  </div>
                </div>
              ))}
            </div>
          ))}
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
                const isMilestone = MILESTONE_FUNNEL_STAGES.has(stage.label)
                return (
                  <div key={stage.label} className="flex-1 min-w-[76px] flex flex-col items-center">
                    <div
                      className={`bg-[#F5F5F5] border rounded-xl w-full h-24 flex flex-col items-center justify-center shadow-sm hover:border-[#D91035]/40 hover:bg-[#FFFFFF] transition-all group ${
                        isMilestone
                          ? "border-[#0D0D0D]/15 border-t-2 border-t-[#D91035]"
                          : "border-[#0D0D0D]/10"
                      }`}
                    >
                      <span className="text-3xl font-black text-[#0D0D0D] leading-none">
                        {stage.count}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider text-center mt-3 leading-tight px-1 break-words ${
                        isMilestone ? "text-[#0D0D0D]" : "text-[#676767]"
                      }`}
                    >
                      {stage.label}
                    </span>
                  </div>
                )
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
                      const widthPercent = (recruiter.submitted / maxSubmitted) * 100
                      const isTop = idx === 0
                      const roleLabel =
                        recruiter.role === "ASSOCIATE_PARTNER" ? "Associate Partner" : "Recruiter"
                      return (
                        <tr key={recruiter.id} className="group hover:bg-[#F5F5F5] transition-colors">
                          <td className="py-3">
                            <span
                              className={`inline-flex items-center justify-center w-5 h-5 rounded text-[10px] font-bold ${
                                isTop
                                  ? "bg-[#D91035] text-[#FFFFFF]"
                                  : "bg-[#F5F5F5] border border-[#0D0D0D]/15 text-[#676767]"
                              }`}
                            >
                              {idx + 1}
                            </span>
                          </td>
                          <td className="px-2 py-3 whitespace-nowrap">
                            <div className="text-sm font-semibold text-[#0D0D0D]">{recruiter.name}</div>
                          </td>
                          <td className="px-2 py-3 whitespace-nowrap text-sm text-[#676767]">{roleLabel}</td>
                          <td className="px-2 py-3 text-center whitespace-nowrap text-sm text-[#0D0D0D] font-bold">
                            {recruiter.submitted}
                          </td>
                          <td className="px-2 py-3 text-center whitespace-nowrap text-sm text-[#D91035] font-bold">
                            {recruiter.selected}
                          </td>
                          <td className="py-3 whitespace-nowrap w-1/4">
                            <div className="flex items-center justify-end">
                              <div className="w-full max-w-[60px] bg-[#F5F5F5] rounded h-1.5 overflow-hidden border border-[#0D0D0D]/10">
                                <div
                                  className="bg-[#D91035] h-full rounded"
                                  style={{ width: `${widthPercent}%` }}
                                ></div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                    {topRecruiters.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-sm text-[#676767]">
                          No recruiter data available.
                        </td>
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
                <Link href="/applications" className="text-xs font-semibold text-[#D91035] hover:underline">
                  View All
                </Link>
              </h2>
              <div className="flex-1 space-y-4">
                {recentApplications.map((app) => {
                  const isHighlightStage = app.status === "SELECTED" || app.status === "JOINED"
                  return (
                    <div
                      key={app.id}
                      className="flex items-start justify-between gap-4 p-3 rounded-lg hover:bg-[#F5F5F5] border border-transparent hover:border-[#0D0D0D]/10 transition-colors"
                    >
                      <div className="flex items-start gap-3">
                        <div className="mt-1.5 w-2 h-2 rounded-full bg-[#D91035] shrink-0"></div>
                        <div>
                          <p className="text-sm text-[#0D0D0D] font-semibold">
                            {app.candidate.firstName} {app.candidate.lastName || ""}
                          </p>
                          <p className="text-xs text-[#676767] mt-0.5">
                            Applied for <span className="font-medium text-[#0D0D0D]">{app.job.title}</span>
                          </p>
                          <p className="text-[10px] text-[#676767] mt-1 uppercase tracking-wider">
                            {timeAgo(app.updatedAt)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase border whitespace-nowrap ${
                          isHighlightStage
                            ? "bg-[#D91035]/10 text-[#D91035] border-[#D91035]/20"
                            : "bg-[#F5F5F5] text-[#0D0D0D] border-[#0D0D0D]/15"
                        }`}
                      >
                        {app.status.replace(/_/g, " ")}
                      </span>
                    </div>
                  )
                })}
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
              <Link href="/candidates" className="text-xs font-semibold text-[#D91035] hover:underline">
                View Directory
              </Link>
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
                    const firstApp = candidate.applications?.[0]
                    const appliedJob = firstApp?.job

                    return (
                      <tr key={candidate.id} className="group hover:bg-[#F5F5F5] transition-colors">
                        <td className="py-3 overflow-hidden">
                          <Link
                            href={`/candidates/${candidate.id}`}
                            className="text-sm font-semibold text-[#0D0D0D] hover:text-[#D91035] transition-colors block truncate"
                            title={`${candidate.firstName} ${candidate.lastName || ""}`}
                          >
                            {candidate.firstName} {candidate.lastName || ""}
                          </Link>
                        </td>
                        <td className="px-4 py-3 overflow-hidden text-sm text-[#0D0D0D]">
                          <div className="truncate" title={appliedJob?.title || "N/A"}>
                            {appliedJob?.title || "N/A"}
                          </div>
                        </td>
                        <td className="px-4 py-3 overflow-hidden text-sm text-[#676767]">
                          <div className="truncate" title={appliedJob?.company?.name || "N/A"}>
                            {appliedJob?.company?.name || "N/A"}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap text-sm text-[#0D0D0D]">
                          {candidate.experience || "N/A"}
                        </td>
                        <td className="px-4 py-3 overflow-hidden text-sm text-[#676767]">
                          <div className="truncate" title={candidate.recruiter?.name || "System Admin"}>
                            {candidate.recruiter?.name || "System Admin"}
                          </div>
                        </td>
                        <td className="py-3 text-right whitespace-nowrap text-sm text-[#676767]">
                          {new Date(candidate.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    )
                  })}
                  {recentCandidates.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-sm text-[#676767]">
                        No candidates submitted recently.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
