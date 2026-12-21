"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

const PIPELINE_STATUSES = [
  "SUBMITTED",
  "SCREENING",
  "SHORTLISTED",
  "SUBMITTED_TO_CLIENT",
  "L1_SCHEDULED",
  "L1_CLEARED",
  "L2_SCHEDULED",
  "L2_CLEARED",
  "FINAL_ROUND_SCHEDULED",
  "SELECTED",
  "REJECTED",
  "JOINED",
  "BACKED_OUT"
]

type Application = {
  id: string
  status: string
  candidate: { firstName: string; lastName: string | null }
  job: { title: string }
}

export default function KanbanBoard({ initialApplications, isAdmin = false, useBrandTheme = false }: { initialApplications: Application[]; isAdmin?: boolean; useBrandTheme?: boolean }) {
  const showBrandTheme = isAdmin || useBrandTheme
  const [applications, setApplications] = useState(initialApplications)
  const [toastMessage, setToastMessage] = useState<{ text: string, type: 'success' | 'error' } | null>(null)
  const [selectedModalState, setSelectedModalState] = useState<{ appId: string, show: boolean, requiresOutcome: boolean, round: string, candidateName: string }>({ appId: '', show: false, requiresOutcome: false, round: '', candidateName: '' })
  const [modalForm, setModalForm] = useState({ offeredCTC: '', expectedJoiningDate: '', outcome: '' })

  const [reasonModalState, setReasonModalState] = useState<{ appId: string, show: boolean, status: 'REJECTED' | 'BACKED_OUT', candidateName: string, requiresOutcome: boolean, round: string }>({ appId: '', show: false, status: 'REJECTED', candidateName: '', requiresOutcome: false, round: '' })
  const [reasonForm, setReasonForm] = useState({ reason: '', outcome: '' })

  const [interviewModalState, setInterviewModalState] = useState<{ appId: string, show: boolean, status: string, candidateName: string, requiresOutcome: boolean, round: string }>({ appId: '', show: false, status: '', candidateName: '', requiresOutcome: false, round: '' })
  const [interviewForm, setInterviewForm] = useState({ date: '', time: '', mode: 'ONLINE', round: 'L1', meetingLink: '', outcome: '' })

  const [outcomeModalState, setOutcomeModalState] = useState<{ appId: string, show: boolean, newStatus: string, candidateName: string, round: string }>({ appId: '', show: false, newStatus: '', candidateName: '', round: '' })
  const [outcomeForm, setOutcomeForm] = useState({ outcome: '' })


  const router = useRouter()

  const showToast = (text: string, type: 'success' | 'error') => {
    setToastMessage({ text, type })
    setTimeout(() => setToastMessage(null), 3000)
  }

  const handleStatusChange = async (appId: string, newStatus: string) => {
    const app = applications.find(a => a.id === appId);
    if (!app) return;

    const requiresOutcome = app.status === 'L1_SCHEDULED' || app.status === 'L2_SCHEDULED';
    const round = app.status === 'L1_SCHEDULED' ? 'L1' : app.status === 'L2_SCHEDULED' ? 'L2' : '';
    const candidateName = `${app.candidate.firstName} ${app.candidate.lastName || ''}`.trim();

    if (newStatus === 'SELECTED') {
      setSelectedModalState({ appId, show: true, requiresOutcome, round, candidateName })
      setModalForm({ offeredCTC: '', expectedJoiningDate: '', outcome: '' })
      return
    }

    if (newStatus === 'REJECTED' || newStatus === 'BACKED_OUT') {
      setReasonModalState({ appId, show: true, status: newStatus as 'REJECTED' | 'BACKED_OUT', candidateName, requiresOutcome, round })
      setReasonForm({ reason: '', outcome: '' })
      return
    }

    if (['L1_SCHEDULED', 'L2_SCHEDULED', 'FINAL_ROUND_SCHEDULED'].includes(newStatus)) {
      setInterviewForm({
        date: '',
        time: '',
        mode: 'ONLINE',
        round: newStatus === 'L1_SCHEDULED' ? 'L1' : newStatus === 'L2_SCHEDULED' ? 'L2' : 'FINAL_ROUND',
        meetingLink: '',
        outcome: ''
      })
      setInterviewModalState({ appId, show: true, status: newStatus, candidateName, requiresOutcome, round })
      return
    }

    if (requiresOutcome) {
      setOutcomeModalState({ appId, show: true, newStatus, candidateName, round })
      setOutcomeForm({ outcome: '' })
      return
    }

    await performStatusUpdate(appId, newStatus)
  }

  const performStatusUpdate = async (appId: string, newStatus: string, payload?: { offeredCTC?: number, expectedJoiningDate?: string, statusChangeReason?: string, interviewData?: any, interviewOutcome?: string }) => {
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

  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const offeredCTC = parseFloat(modalForm.offeredCTC)
    if (isNaN(offeredCTC) || !modalForm.expectedJoiningDate) {
      alert("Both Final Offered CTC and Expected Joining Date are required.")
      return
    }

    const { appId } = selectedModalState
    setSelectedModalState({ appId: '', show: false , requiresOutcome: false, round: '', candidateName: '' })
    await performStatusUpdate(appId, 'SELECTED', {
      offeredCTC,
      expectedJoiningDate: new Date(modalForm.expectedJoiningDate).toISOString(),
      ...(selectedModalState.requiresOutcome ? { interviewOutcome: modalForm.outcome } : {})
    })
  }

  const handleModalCancel = () => {
    setSelectedModalState({ appId: '', show: false, requiresOutcome: false, round: '', candidateName: '' })
    setApplications([...applications])
  }

  const handleReasonModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const reason = reasonForm.reason.trim();
    if (!reason) {
      alert("A reason is required.");
      return;
    }

    const { appId, status } = reasonModalState
    setReasonModalState({ appId: '', show: false, status: 'REJECTED', candidateName: '' , requiresOutcome: false, round: '' })

    await performStatusUpdate(appId, status, { statusChangeReason: reason, ...(reasonModalState.requiresOutcome ? { interviewOutcome: reasonForm.outcome } : {}) })
  }

  const handleReasonModalCancel = () => {
    setReasonModalState({ appId: '', show: false, status: 'REJECTED', candidateName: '', requiresOutcome: false, round: '' })
    setApplications([...applications])
  }

  const handleInterviewModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!interviewForm.date || !interviewForm.time || !interviewForm.mode || !interviewForm.round) {
      alert("Please fill out all required fields.")
      return
    }

    const { appId, status } = interviewModalState
    setInterviewModalState({ appId: '', show: false, status: '', candidateName: '' , requiresOutcome: false, round: '' })

    const combinedDate = new Date(`${interviewForm.date}T${interviewForm.time}`)

    await performStatusUpdate(appId, status, {
      interviewData: {
        interviewDate: combinedDate.toISOString(),
        mode: interviewForm.mode,
        round: interviewForm.round,
        meetingLink: interviewForm.meetingLink
      }
    })
  }

  const handleInterviewModalCancel = () => {
    setInterviewModalState({ appId: '', show: false, status: '', candidateName: '', requiresOutcome: false, round: '' })
    setApplications([...applications])
  }


  const handleOutcomeModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const { appId, newStatus } = outcomeModalState
    setOutcomeModalState({ appId: '', show: false, newStatus: '', candidateName: '', round: '' })
    await performStatusUpdate(appId, newStatus, { interviewOutcome: outcomeForm.outcome })
  }

  const handleOutcomeModalCancel = () => {
    setOutcomeModalState({ appId: '', show: false, newStatus: '', candidateName: '', round: '' })
    setApplications([...applications])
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
        {selectedModalState.show && (
          <div className="fixed inset-0 z-50 flex items-start justify-center pt-12 p-4 bg-black/50" style={{ backdropFilter: 'blur(4px)' }}>
            <div className={`${showBrandTheme ? "bg-[#FFFFFF]" : "bg-primary"} border border-border rounded-xl shadow-2xl w-full max-w-md flex flex-col max-h-[calc(100vh-96px)]`}>
              <div className="p-6 border-b border-border shrink-0">
                <h3 className="text-xl font-bold text-light">Candidate Selected</h3>
                <p className="text-sm text-muted mt-1">Please provide the final offer details to proceed.</p>
              </div>
              <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
                <form id="selected-form" onSubmit={handleModalSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-light mb-1">Final Offered CTC</label>
                    <input
                      type="number"
                      required
                      value={modalForm.offeredCTC}
                      onChange={(e) => setModalForm(prev => ({ ...prev, offeredCTC: e.target.value }))}
                      className="w-full rounded-md border border-border bg-primary-lighter px-3 py-2 text-sm text-light focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                      placeholder="e.g. 1500000"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-light mb-1">Expected Joining Date</label>
                    <input
                      type="date"
                      required
                      value={modalForm.expectedJoiningDate}
                      onChange={(e) => setModalForm(prev => ({ ...prev, expectedJoiningDate: e.target.value }))}
                      className="w-full rounded-md border border-border bg-primary-lighter px-3 py-2 text-sm text-light focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                    />
                  </div>
                  {selectedModalState.requiresOutcome && (
                    <div className="mt-4 p-4 border border-accent/30 rounded-lg bg-accent/5">
                      <label className="block text-sm font-medium text-light mb-2 flex items-center gap-2">
                        <svg className="w-4 h-4 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        What happened in the {selectedModalState.round} Interview? <span className={showBrandTheme ? "text-[#D91035]" : "text-red-500"}>*</span>
                      </label>
                      <select
                        required
                        value={modalForm.outcome}
                        onChange={(e) => setModalForm(prev => ({ ...prev, outcome: e.target.value }))}
                        className="w-full rounded-md border border-border bg-primary-lighter px-3 py-2 text-sm text-light focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                      >
                        <option value="" disabled>Select an outcome...</option>
                        <option value="COMPLETED">Completed</option>
                        <option value="CANCELLED">Cancelled</option>
                        <option value="NO_SHOW">No Show</option>
                      </select>
                      <p className="text-xs text-muted mt-2">
                        The candidate is currently in an interview stage. You must select the outcome of the interview before changing their status.
                      </p>
                    </div>
                  )}

                </form>
              </div>
              <div className={`p-6 border-t border-border ${showBrandTheme ? "bg-[#F5F5F5]" : "bg-primary-lighter"} flex justify-end gap-3 shrink-0 rounded-b-xl`}>
                <button
                  type="button"
                  onClick={handleModalCancel}
                  className={`px-4 py-2 border border-border rounded-md text-sm font-medium text-light transition-colors ${showBrandTheme ? "bg-[#FFFFFF] hover:bg-[#F5F5F5]" : "bg-primary hover:bg-border"}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="selected-form"
                  className="px-4 py-2 bg-accent text-primary rounded-md text-sm font-bold hover:bg-accent-hover transition-colors"
                >
                  Confirm Selected
                </button>
              </div>
            </div>
          </div>
        )}

        {interviewModalState.show && (
          <div className="fixed inset-0 z-50 flex items-start justify-center pt-12 p-4 bg-black/50" style={{ backdropFilter: 'blur(4px)' }}>
            <div className={`${showBrandTheme ? "bg-[#FFFFFF]" : "bg-primary"} border border-border rounded-xl shadow-2xl w-full max-w-lg flex flex-col max-h-[calc(100vh-96px)]`}>
              <div className="p-6 border-b border-border shrink-0">
                <h3 className="text-xl font-bold text-light">Schedule Interview</h3>
                <p className="text-sm text-accent font-medium mt-2">{interviewModalState.candidateName}</p>
                <p className="text-sm text-muted mt-1">Please provide the interview details to proceed to {interviewModalState.status.replace(/_/g, ' ')}.</p>
              </div>
              <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
                <form id="interview-form" onSubmit={handleInterviewModalSubmit} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-light mb-1">Interview Date <span className={showBrandTheme ? "text-[#D91035]" : "text-red-500"}>*</span></label>
                      <input
                        type="date"
                        required
                        value={interviewForm.date}
                        onChange={(e) => setInterviewForm(prev => ({ ...prev, date: e.target.value }))}
                        className="w-full rounded-md border border-border bg-primary-lighter px-3 py-2 text-sm text-light focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-light mb-1">Interview Time <span className={showBrandTheme ? "text-[#D91035]" : "text-red-500"}>*</span></label>
                      <input
                        type="time"
                        required
                        value={interviewForm.time}
                        onChange={(e) => setInterviewForm(prev => ({ ...prev, time: e.target.value }))}
                        className="w-full rounded-md border border-border bg-primary-lighter px-3 py-2 text-sm text-light focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-light mb-1">Interview Mode <span className={showBrandTheme ? "text-[#D91035]" : "text-red-500"}>*</span></label>
                      <select
                        required
                        value={interviewForm.mode}
                        onChange={(e) => setInterviewForm(prev => ({ ...prev, mode: e.target.value }))}
                        className="w-full rounded-md border border-border bg-primary-lighter px-3 py-2 text-sm text-light focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                      >
                        <option value="ONLINE">Online</option>
                        <option value="OFFLINE">Offline</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-light mb-1">Interview Round <span className={showBrandTheme ? "text-[#D91035]" : "text-red-500"}>*</span></label>
                      <select
                        required
                        value={interviewForm.round}
                        onChange={(e) => setInterviewForm(prev => ({ ...prev, round: e.target.value }))}
                        className={`w-full rounded-md border border-border px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent ${showBrandTheme ? "bg-[#F5F5F5] text-[#676767]" : "bg-primary-lighter text-light bg-gray-800"}`}
                        disabled
                      >
                        <option value="L1">L1</option>
                        <option value="L2">L2</option>
                        <option value="FINAL_ROUND">Final Round</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-light mb-1">Meeting Link (Optional)</label>
                    <input
                      type="url"
                      value={interviewForm.meetingLink}
                      onChange={(e) => setInterviewForm(prev => ({ ...prev, meetingLink: e.target.value }))}
                      className="w-full rounded-md border border-border bg-primary-lighter px-3 py-2 text-sm text-light focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                      placeholder="https://meet.google.com/..."
                    />
                  </div>
                  {interviewModalState.requiresOutcome && (
                    <div className="mt-4 p-4 border border-accent/30 rounded-lg bg-accent/5">
                      <label className="block text-sm font-medium text-light mb-2 flex items-center gap-2">
                        <svg className="w-4 h-4 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        What happened in the {interviewModalState.round} Interview? <span className={showBrandTheme ? "text-[#D91035]" : "text-red-500"}>*</span>
                      </label>
                      <select
                        required
                        value={interviewForm.outcome}
                        onChange={(e) => setInterviewForm(prev => ({ ...prev, outcome: e.target.value }))}
                        className="w-full rounded-md border border-border bg-primary-lighter px-3 py-2 text-sm text-light focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                      >
                        <option value="" disabled>Select an outcome...</option>
                        <option value="COMPLETED">Completed</option>
                        <option value="CANCELLED">Cancelled</option>
                        <option value="NO_SHOW">No Show</option>
                      </select>
                      <p className="text-xs text-muted mt-2">
                        The candidate is currently in an interview stage. You must select the outcome of the interview before changing their status.
                      </p>
                    </div>
                  )}

                </form>
              </div>
              <div className={`p-6 border-t border-border ${showBrandTheme ? "bg-[#F5F5F5]" : "bg-primary-lighter"} flex justify-end gap-3 shrink-0 rounded-b-xl`}>
                <button
                  type="button"
                  onClick={handleInterviewModalCancel}
                  className={`px-4 py-2 border border-border rounded-md text-sm font-medium text-light transition-colors ${showBrandTheme ? "bg-[#FFFFFF] hover:bg-[#F5F5F5]" : "bg-primary hover:bg-border"}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="interview-form"
                  className="px-4 py-2 bg-accent text-primary rounded-md text-sm font-bold hover:bg-accent-hover transition-colors"
                >
                  Schedule Interview
                </button>
              </div>
            </div>
          </div>
        )}

        {reasonModalState.show && (
          <div className="fixed inset-0 z-50 flex items-start justify-center pt-12 p-4 bg-black/50" style={{ backdropFilter: 'blur(4px)' }}>
            <div className={`${showBrandTheme ? "bg-[#FFFFFF]" : "bg-primary"} border border-border rounded-xl shadow-2xl w-full max-w-md flex flex-col max-h-[calc(100vh-96px)]`}>
              <div className="p-6 border-b border-border shrink-0">
                <h3 className="text-xl font-bold text-light">{reasonModalState.status === 'REJECTED' ? 'Reject Candidate' : 'Back Out Candidate'}</h3>
                <p className="text-sm text-accent font-medium mt-2">{reasonModalState.candidateName}</p>
                <p className="text-sm text-muted mt-1">Please provide a reason for {reasonModalState.status === 'REJECTED' ? 'rejecting' : 'backing out'} this candidate.</p>
              </div>
              <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
                <form id="reason-form" onSubmit={handleReasonModalSubmit} className="space-y-4">
                  <div>
                    <textarea
                      required
                      value={reasonForm.reason}
                      onChange={(e) => setReasonForm(prev => ({ ...prev, reason: e.target.value }))}
                      className={`w-full rounded-md border border-border bg-primary-lighter px-3 py-2 text-sm text-light focus:outline-none focus:ring-1 min-h-[100px] resize-y custom-scrollbar ${showBrandTheme ? "focus:border-[#D91035] focus:ring-[#D91035]" : "focus:border-red-500 focus:ring-red-500"}`}
                      placeholder={`Enter ${reasonModalState.status === 'REJECTED' ? 'rejection' : 'back out'} reason...`}
                    />
                  </div>
                  {reasonModalState.requiresOutcome && (
                    <div className="mt-4 p-4 border border-accent/30 rounded-lg bg-accent/5">
                      <label className="block text-sm font-medium text-light mb-2 flex items-center gap-2">
                        <svg className="w-4 h-4 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        What happened in the {reasonModalState.round} Interview? <span className={showBrandTheme ? "text-[#D91035]" : "text-red-500"}>*</span>
                      </label>
                      <select
                        required
                        value={reasonForm.outcome}
                        onChange={(e) => setReasonForm(prev => ({ ...prev, outcome: e.target.value }))}
                        className="w-full rounded-md border border-border bg-primary-lighter px-3 py-2 text-sm text-light focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                      >
                        <option value="" disabled>Select an outcome...</option>
                        <option value="COMPLETED">Completed</option>
                        <option value="CANCELLED">Cancelled</option>
                        <option value="NO_SHOW">No Show</option>
                      </select>
                      <p className="text-xs text-muted mt-2">
                        The candidate is currently in an interview stage. You must select the outcome of the interview before changing their status.
                      </p>
                    </div>
                  )}

                </form>
              </div>
              <div className={`p-6 border-t border-border ${showBrandTheme ? "bg-[#F5F5F5]" : "bg-primary-lighter"} flex justify-end gap-3 shrink-0 rounded-b-xl`}>
                <button
                  type="button"
                  onClick={handleReasonModalCancel}
                  className={`px-4 py-2 border border-border rounded-md text-sm font-medium text-light transition-colors ${showBrandTheme ? "bg-[#FFFFFF] hover:bg-[#F5F5F5]" : "bg-primary hover:bg-border"}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="reason-form"
                  className={`px-4 py-2 rounded-md text-sm font-bold transition-colors ${showBrandTheme ? "bg-[#D91035] text-[#F5F5F5] hover:opacity-90" : "bg-red-600 text-white hover:bg-red-700"}`}
                >
                  {reasonModalState.status === 'REJECTED' ? 'Reject Candidate' : 'Back Out Candidate'}
                </button>
              </div>
            </div>
          </div>
        )}


        {outcomeModalState.show && (
          <div className="fixed inset-0 z-50 flex items-start justify-center pt-12 p-4 bg-black/50" style={{ backdropFilter: 'blur(4px)' }}>
            <div className={`${showBrandTheme ? "bg-[#FFFFFF]" : "bg-primary"} border border-border rounded-xl shadow-2xl w-full max-w-md flex flex-col max-h-[calc(100vh-96px)]`}>
              <div className="p-6 border-b border-border shrink-0">
                <h3 className="text-xl font-bold text-light">Interview Outcome Required</h3>
                <p className="text-sm text-accent font-medium mt-2">{outcomeModalState.candidateName}</p>
              </div>
              <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
                <form id="outcome-form" onSubmit={handleOutcomeModalSubmit} className="space-y-4">
                  <div className="p-4 border border-accent/30 rounded-lg bg-accent/5">
                    <label className="block text-sm font-medium text-light mb-2 flex items-center gap-2">
                      <svg className="w-4 h-4 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      What happened in the {outcomeModalState.round} Interview? <span className={showBrandTheme ? "text-[#D91035]" : "text-red-500"}>*</span>
                    </label>
                    <select
                      required
                      value={outcomeForm.outcome}
                      onChange={(e) => setOutcomeForm(prev => ({ ...prev, outcome: e.target.value }))}
                      className="w-full rounded-md border border-border bg-primary-lighter px-3 py-2 text-sm text-light focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                    >
                      <option value="" disabled>Select an outcome...</option>
                      <option value="COMPLETED">Completed</option>
                      <option value="CANCELLED">Cancelled</option>
                      <option value="NO_SHOW">No Show</option>
                    </select>
                    <p className="text-xs text-muted mt-2">
                      The candidate is currently in an interview stage. You must select the outcome of the interview before changing their status to {outcomeModalState.newStatus.replace(/_/g, ' ')}.
                    </p>
                  </div>
                </form>
              </div>
              <div className={`p-6 border-t border-border ${showBrandTheme ? "bg-[#F5F5F5]" : "bg-primary-lighter"} flex justify-end gap-3 shrink-0 rounded-b-xl`}>
                <button
                  type="button"
                  onClick={handleOutcomeModalCancel}
                  className={`px-4 py-2 border border-border rounded-md text-sm font-medium text-light transition-colors ${showBrandTheme ? "bg-[#FFFFFF] hover:bg-[#F5F5F5]" : "bg-primary hover:bg-border"}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="outcome-form"
                  className="px-4 py-2 bg-accent text-primary rounded-md text-sm font-bold hover:bg-accent-hover transition-colors"
                >
                  Continue Move
                </button>
              </div>
            </div>
          </div>
        )}

        {PIPELINE_STATUSES.map(status => (
          <div key={status} className="flex w-80 flex-shrink-0 flex-col rounded-2xl bg-primary-lighter border border-border p-4 shadow-sm">
            <h3 className="mb-4 text-xs font-bold text-muted uppercase tracking-wider border-b border-border pb-2">{status === "L1_SCHEDULED" ? "L1 Schedule" : status === "L2_SCHEDULED" ? "L2 Schedule" : status === "FINAL_ROUND_SCHEDULED" ? "Final Round Schedule" : status === "SUBMITTED_TO_CLIENT" ? "Submitted To Client" : status.replace(/_/g, ' ')}</h3>
            <div className="flex flex-1 flex-col gap-3 overflow-y-auto custom-scrollbar pr-1">
              {applications.filter(app => app.status === status).map(app => (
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
              {applications.filter(app => app.status === status).length === 0 && (
                <div className="rounded-xl border-2 border-dashed border-border/50 p-6 flex items-center justify-center h-24">
                  <span className="text-xs font-medium text-muted">No applications</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
