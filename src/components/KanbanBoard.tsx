"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { PIPELINE_STATUSES } from "@/lib/applicationStatus"
import ApplicationStatusModals, {
  ApplicationTransitionPayload,
  AssociatePartnerOption,
  doesTransitionRequireModal,
  PendingStatusTransition,
} from "@/components/ApplicationStatusModals"

type Application = {
  id: string
  status: string
  candidate: { firstName: string; lastName: string | null }
  job: { title: string }
}

export default function KanbanBoard({
  initialApplications,
  isAdmin = false,
  useBrandTheme = false,
  associatePartners = [],
}: {
  initialApplications: Application[]
  isAdmin?: boolean
  useBrandTheme?: boolean
  associatePartners?: AssociatePartnerOption[]
}) {
  const showBrandTheme = isAdmin || useBrandTheme
  const [applications, setApplications] = useState(initialApplications)
  const [prevInitialApplications, setPrevInitialApplications] = useState(initialApplications)
  const [toastMessage, setToastMessage] = useState<{ text: string, type: 'success' | 'error' } | null>(null)
  const [pendingTransition, setPendingTransition] = useState<PendingStatusTransition | null>(null)
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  if (initialApplications !== prevInitialApplications) {
    setPrevInitialApplications(initialApplications)
    setApplications(initialApplications)
  }

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current)
      }
    }
  }, [])

  const applicationsByStatus = useMemo(() => {
    const grouped: Record<string, Application[]> = {}
    for (const status of PIPELINE_STATUSES) {
      grouped[status] = []
    }
    for (const app of applications) {
      if (grouped[app.status]) {
        grouped[app.status].push(app)
      } else {
        grouped[app.status] = [app]
      }
    }
    return grouped
  }, [applications])

  const router = useRouter()

  const showToast = (text: string, type: 'success' | 'error') => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current)
    }
    setToastMessage({ text, type })
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 3000)
  }

  const handleStatusChange = async (appId: string, newStatus: string) => {
    const app = applications.find(a => a.id === appId);
    if (!app || app.status === newStatus) return;

    const candidateName = `${app.candidate.firstName} ${app.candidate.lastName || ''}`.trim();

    if (doesTransitionRequireModal(app.status, newStatus)) {
      setPendingTransition({
        appId,
        currentStatus: app.status,
        newStatus,
        candidateName,
      })
      return
    }

    await performStatusUpdate(appId, newStatus)
  }

  const performStatusUpdate = async (appId: string, newStatus: string, payload?: ApplicationTransitionPayload) => {
    setPendingTransition(null)
    // Save previous state for rollback
    const previousApplications = [...applications]

    // Optimistic update
    setApplications(prev =>
      prev.map(app => app.id === appId ? { ...app, status: newStatus } : app)
    )

    try {
      const res = await fetch(`/api/applications/${appId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus, ...payload })
      })

      if (!res.ok) {
        const errorData = await res.json()
        throw new Error(errorData.error || "Failed to update status")
      }

      showToast(`Status successfully updated to ${newStatus.replace('_', ' ')}`, 'success')
      router.refresh()
    } catch(e: any) {
      console.error("Status Update Error:", e)
      // Rollback optimistic update
      setApplications(previousApplications)
      showToast(e.message || "Failed to update status. Changes reverted.", 'error')
    }
  }

  return (
    <div className="relative">
      {toastMessage && (
        <div className={`fixed top-4 right-4 z-50 px-6 py-3 rounded-xl shadow-2xl border font-bold text-sm transition-all animate-fade-in ${
          showBrandTheme
            ? toastMessage.type === 'success'
              ? 'bg-[#FFFFFF] text-[#0D0D0D] border-[#0D0D0D]/15 border-l-4 border-l-[#D91035]'
              : 'bg-[#FFFFFF] text-[#D91035] border-[#D91035]/40'
            : toastMessage.type === 'success'
              ? 'bg-green-900/20 text-green-400 border-green-500/50'
              : 'bg-red-900/20 text-red-400 border-red-500/50'
        }`}>
          {toastMessage.text}
        </div>
      )}

      <div className="flex h-[calc(100vh-12rem)] space-x-4 overflow-x-auto pb-4 custom-scrollbar">
        <ApplicationStatusModals
          key={pendingTransition ? `${pendingTransition.appId}-${pendingTransition.newStatus}` : "none"}
          pendingTransition={pendingTransition}
          showBrandTheme={showBrandTheme}
          isAdmin={isAdmin}
          associatePartners={associatePartners}
          onConfirm={performStatusUpdate}
          onCancel={() => {
            setPendingTransition(null)
            setApplications([...applications])
          }}
        />

        {PIPELINE_STATUSES.map(status => {
          const columnApps = applicationsByStatus[status] || []
          return (
            <div key={status} className={`flex w-80 flex-shrink-0 flex-col rounded-2xl bg-primary-lighter border p-4 shadow-sm ${showBrandTheme ? "border-[#D91035]" : "border-border"}`}>
              <h3 className="mb-4 text-xs font-bold text-muted uppercase tracking-wider border-b border-border pb-2">{status === "L1_SCHEDULED" ? "L1 Schedule" : status === "L2_SCHEDULED" ? "L2 Schedule" : status === "FINAL_ROUND_SCHEDULED" ? "Final Round Schedule" : status === "SUBMITTED_TO_CLIENT" ? "Submitted To Client" : status.replace(/_/g, ' ')}</h3>
              <div className="flex flex-1 flex-col gap-3 overflow-y-auto custom-scrollbar pr-1">
                {columnApps.map(app => (
                  <div key={app.id} className="rounded-xl bg-primary border border-border hover:border-accent/50 transition-colors p-4 shadow-sm text-light">
                    <p className="font-bold text-sm text-light">{app.candidate.firstName} {app.candidate.lastName || ''}</p>
                    <p className="text-xs text-muted mb-4 truncate">{app.job.title}</p>

                    <select
                      className="block w-full rounded-lg border border-border bg-primary-lighter px-3 py-2 text-xs font-medium shadow-sm focus:border-accent focus:ring-1 focus:ring-accent transition-all cursor-pointer"
                      value={app.status}
                      onChange={(e) => handleStatusChange(app.id, e.target.value)}
                    >
                      {PIPELINE_STATUSES.map(s => (
                        <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                  </div>
                ))}
                {columnApps.length === 0 && (
                  <div className="rounded-xl border-2 border-dashed border-border/50 p-6 flex items-center justify-center h-24">
                    <span className="text-xs font-medium text-muted">No applications</span>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
