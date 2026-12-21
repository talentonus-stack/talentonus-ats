"use client"

import React, { useState } from "react"
import Link from "next/link"
import { Eye, Edit2, Trash2 } from "lucide-react"
import { deleteJob } from "./actions"
import { useRouter } from "next/navigation"

export default function JobListingClient({ initialJobs, isAdmin, useBrandTheme = false }: { initialJobs: any[], isAdmin: boolean, useBrandTheme?: boolean }) {
  const showBrandTheme = isAdmin || useBrandTheme
  const [jobs, setJobs] = useState(initialJobs)
  const [deleteModal, setDeleteModal] = useState<any | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [toastMessage, setToastMessage] = useState<{ text: string, type: 'success' | 'error' } | null>(null)
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null)
  const router = useRouter()

  const toggleExpand = (jobId: string) => {
    setExpandedJobId(prev => prev === jobId ? null : jobId)
  }

  const getJobStats = (applications: any[]) => {
    let submitted = 0, screening = 0, interviews = 0, selected = 0, rejected = 0, joined = 0;
    if (!applications) return { submitted, screening, interviews, selected, rejected, joined };
    applications.forEach(app => {
      if (app.status === 'SUBMITTED') submitted++;
      else if (['SCREENING', 'SHORTLISTED', 'SUBMITTED_TO_CLIENT'].includes(app.status)) screening++;
      else if (['L1_SCHEDULED', 'L1_CLEARED', 'L2_SCHEDULED', 'L2_CLEARED', 'FINAL_ROUND_SCHEDULED'].includes(app.status)) interviews++;
      else if (app.status === 'SELECTED') selected++;
      else if (app.status === 'REJECTED') rejected++;
      else if (app.status === 'JOINED') joined++;
    });
    return { submitted, screening, interviews, selected, rejected, joined };
  }

  const renderIndicator = (jobId: string) => {
    const isExpanded = expandedJobId === jobId;
    return (
      <div className={`absolute bottom-0 left-0 w-full h-[3px] transition-all duration-300 ${
        showBrandTheme
          ? isExpanded
            ? 'bg-accent'
            : 'bg-transparent group-hover:bg-accent/60'
          : isExpanded
            ? 'bg-accent shadow-[0_-1px_10px_rgba(170,255,0,0.3)]'
            : 'bg-accent/20 group-hover:bg-accent/70 group-hover:shadow-[0_-1px_8px_rgba(170,255,0,0.2)]'
      }`} />
    )
  }

  const showToast = (text: string, type: 'success' | 'error') => {
    setToastMessage({ text, type })
    setTimeout(() => setToastMessage(null), 3000)
  }

  const handleDelete = async () => {
    if (!deleteModal) return
    setIsDeleting(true)
    try {
      const res = await deleteJob(deleteModal.id)
      if (res.success) {
        setJobs(jobs.filter(j => j.id !== deleteModal.id))
        showToast("Job deleted successfully.", 'success')
        setDeleteModal(null)
      } else {
        showToast(res.error || "Failed to delete job.", 'error')
        if (res.error?.includes("applications")) {
           // We can also close the modal so they see the toast, or keep it open.
           // Closing it is cleaner if it's an unrecoverable state like having applications.
           setDeleteModal(null)
        }
      }
    } catch(e: any) {
      showToast(e.message || "Failed to delete job.", 'error')
      setDeleteModal(null)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <>
      {toastMessage && (
        <div className={`fixed top-4 right-4 z-[60] px-6 py-3 rounded-xl shadow-2xl border font-bold text-sm transition-all animate-fade-in ${
          showBrandTheme
            ? toastMessage.type === 'success'
              ? 'bg-[#FFFFFF] text-[#0D0D0D] border-[#0D0D0D]/20'
              : 'bg-[#FFFFFF] text-[#D91035] border-[#D91035]/40'
            : toastMessage.type === 'success'
              ? 'bg-green-900/20 text-green-400 border-green-500/50'
              : 'bg-red-900/20 text-red-400 border-red-500/50'
        }`}>
          {toastMessage.text}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-border bg-primary-lighter shadow-lg">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border">
            <thead className="bg-primary-lighter/50">
              <tr>
                <th className="px-4 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Title / Company</th>
                <th className="px-4 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Experience</th>
                <th className="px-4 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Location</th>
                <th className="px-4 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Priority</th>
                <th className="px-4 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Status</th>
                <th className="px-4 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Posted</th>
                <th className="px-4 py-4 text-right text-xs font-semibold text-muted uppercase tracking-wider pr-6">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-primary-lighter">
              {jobs.map((job) => {
                const isExpanded = expandedJobId === job.id;
                const stats = getJobStats(job.applications);

                return (
                  <React.Fragment key={job.id}>
                    <tr
                      onClick={() => toggleExpand(job.id)}
                      className={`hover:bg-primary/50 transition-colors group cursor-pointer ${isExpanded ? 'bg-primary/30' : ''}`}
                    >
                      <td className="relative px-4 py-4 max-w-[300px]">
                        <div className="flex items-center gap-2">
                          <div className="text-sm font-medium text-light group-hover:text-accent transition-colors truncate" title={job.title}>{job.title}</div>
                          {job.jobReference && (
                            <span className="inline-flex items-center rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-medium text-accent border border-accent/20 shrink-0">
                              {job.jobReference}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-muted mt-1 truncate" title={job.company?.name || 'No Company'}>{job.company?.name || 'No Company'}</div>
                        {renderIndicator(job.id)}
                      </td>
                      <td className="relative whitespace-nowrap px-4 py-4 text-sm text-muted">
                        {job.experience || 'N/A'}
                        {renderIndicator(job.id)}
                      </td>
                      <td className="relative px-4 py-4 text-sm text-muted max-w-[120px] truncate" title={job.location}>
                        {job.location}
                        {renderIndicator(job.id)}
                      </td>
                      <td className="relative whitespace-nowrap px-4 py-4 text-sm">
                        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                          showBrandTheme
                            ? job.priority === 'HIGH'
                              ? 'bg-[#D91035]/10 text-[#D91035] border-[#D91035]/25'
                              : job.priority === 'MEDIUM'
                                ? 'bg-[#0D0D0D]/5 text-[#0D0D0D] border-[#0D0D0D]/20'
                                : 'bg-[#F5F5F5] text-[#676767] border-[#0D0D0D]/15'
                            : job.priority === 'HIGH'
                              ? 'bg-red-900/20 text-red-400 border-red-800/30'
                              : job.priority === 'MEDIUM'
                                ? 'bg-orange-900/20 text-orange-400 border-orange-800/30'
                                : 'bg-accent/10 text-accent border-accent/20'
                        }`}>
                          {job.priority}
                        </span>
                        {renderIndicator(job.id)}
                      </td>
                      <td className="relative whitespace-nowrap px-4 py-4 text-sm">
                        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                          showBrandTheme
                            ? job.status === 'OPEN'
                              ? 'bg-[#0D0D0D]/5 text-[#0D0D0D] border-[#0D0D0D]/20'
                              : job.status === 'ON_HOLD'
                                ? 'bg-[#D91035]/10 text-[#D91035] border-[#D91035]/25'
                                : 'bg-[#F5F5F5] text-[#676767] border-[#0D0D0D]/15'
                            : job.status === 'OPEN'
                              ? 'bg-accent/10 text-accent border-accent/20'
                              : job.status === 'ON_HOLD'
                                ? 'bg-orange-900/20 text-orange-400 border-orange-800/30'
                                : 'bg-border text-muted border-border'
                        }`}>
                          {job.status}
                        </span>
                        {renderIndicator(job.id)}
                      </td>
                      <td className="relative whitespace-nowrap px-4 py-4 text-sm text-muted">
                        {new Date(job.postedDate).toLocaleDateString()}
                        {renderIndicator(job.id)}
                      </td>
                      <td className="relative whitespace-nowrap px-4 py-4 text-right text-sm font-medium pr-6">
                        <div className="flex items-center justify-end gap-3" onClick={(e) => e.stopPropagation()}>
                          <Link href={`/jobs/${job.id}`} className="text-muted hover:text-accent transition-colors" title="View Job">
                            <Eye className="w-4 h-4" />
                          </Link>
                          {isAdmin && (
                            <>
                              <Link href={`/jobs/${job.id}/edit`} className="text-muted hover:text-accent transition-colors" title="Edit Job">
                                <Edit2 className="w-4 h-4" />
                              </Link>
                              <button onClick={() => setDeleteModal(job)} className="text-muted hover:text-[#D91035] transition-colors focus:outline-none" title="Delete Job">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                        {renderIndicator(job.id)}
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="bg-primary-lighter/30">
                        <td colSpan={7} className="px-0 py-0 border-b border-border">
                          <div className="animate-fade-in px-6 py-4 grid grid-cols-3 md:grid-cols-6 divide-x divide-border">
                            <div className="flex flex-col items-center justify-center py-2">
                              <span className="text-xl font-bold text-light">{stats.submitted}</span>
                              <span className="text-[10px] font-medium text-muted uppercase tracking-[0.05em] mt-0.5">Submitted</span>
                            </div>
                            <div className="flex flex-col items-center justify-center py-2">
                              <span className="text-xl font-bold text-light">{stats.screening}</span>
                              <span className="text-[10px] font-medium text-muted uppercase tracking-[0.05em] mt-0.5">Screening</span>
                            </div>
                            <div className="flex flex-col items-center justify-center py-2">
                              <span className="text-xl font-bold text-light">{stats.interviews}</span>
                              <span className="text-[10px] font-medium text-muted uppercase tracking-[0.05em] mt-0.5">Interviews</span>
                            </div>
                            <div className="flex flex-col items-center justify-center py-2 border-t md:border-t-0 border-border md:border-l">
                              <span className="text-xl font-bold text-light">{stats.selected}</span>
                              <span className="text-[10px] font-medium text-muted uppercase tracking-[0.05em] mt-0.5">Selected</span>
                            </div>
                            <div className="flex flex-col items-center justify-center py-2 border-t md:border-t-0 border-border md:border-l">
                              <span className="text-xl font-bold text-light">{stats.rejected}</span>
                              <span className="text-[10px] font-medium text-muted uppercase tracking-[0.05em] mt-0.5">Rejected</span>
                            </div>
                            <div className="flex flex-col items-center justify-center py-2 border-t md:border-t-0 border-border md:border-l">
                              <span className="text-xl font-bold text-light">{stats.joined}</span>
                              <span className="text-[10px] font-medium text-muted uppercase tracking-[0.05em] mt-0.5">Joined</span>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                )
              })}
              {jobs.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-sm text-muted text-center">No jobs found matching your criteria.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {deleteModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-12 p-4 bg-black/50" style={{ backdropFilter: 'blur(4px)' }}>
          <div className={`${showBrandTheme ? 'bg-[#FFFFFF]' : 'bg-primary'} border border-border rounded-xl shadow-2xl w-full max-w-md flex flex-col`}>
            <div className="p-6 border-b border-border shrink-0">
              <h3 className="text-xl font-bold text-light">Delete Job</h3>
            </div>
            <div className="p-6">
              <p className="text-sm text-muted">
                Are you sure you want to permanently delete this job?
                <br />
                This action cannot be undone.
              </p>
            </div>
            <div className={`p-6 border-t border-border ${showBrandTheme ? 'bg-[#F5F5F5]' : 'bg-primary-lighter'} flex justify-end gap-3 shrink-0 rounded-b-xl`}>
              <button
                type="button"
                onClick={() => setDeleteModal(null)}
                disabled={isDeleting}
                className={`px-4 py-2 border border-border rounded-md text-sm font-medium text-light transition-colors disabled:opacity-50 ${showBrandTheme ? 'bg-[#FFFFFF] hover:bg-[#F5F5F5]' : 'bg-primary hover:bg-border'}`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className={`px-4 py-2 rounded-md text-sm font-bold transition-colors disabled:opacity-50 flex items-center gap-2 ${showBrandTheme ? 'bg-[#D91035] text-[#FFFFFF] hover:bg-[#D91035]/90' : 'bg-red-600 text-white hover:bg-red-700'}`}
              >
                {isDeleting ? 'Deleting...' : 'Delete Job'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
