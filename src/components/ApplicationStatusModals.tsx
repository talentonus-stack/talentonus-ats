"use client"

import React, { useState } from "react"
import { getInterviewRoundForStatus, requiresPreviousInterviewOutcome } from "@/lib/applicationStatus"

export type AssociatePartnerOption = {
  id: string
  name: string | null
  email: string
}

export type ApplicationTransitionPayload = {
  offeredCTC?: number
  expectedJoiningDate?: string
  associatePartnerId?: string | null
  statusChangeReason?: string
  interviewData?: {
    interviewDate: string
    mode: string
    round: string
    meetingLink: string
  }
  interviewOutcome?: string
}

export type PendingStatusTransition = {
  appId: string
  currentStatus: string
  newStatus: string
  candidateName: string
}

interface ApplicationStatusModalsProps {
  pendingTransition: PendingStatusTransition | null
  showBrandTheme?: boolean
  isAdmin?: boolean
  associatePartners?: AssociatePartnerOption[]
  isSubmitting?: boolean
  onConfirm: (appId: string, newStatus: string, payload?: ApplicationTransitionPayload) => Promise<void> | void
  onCancel: () => void
}

function InterviewOutcomeField({
  round,
  value,
  onChange,
  subtitle,
  showBrandTheme,
}: {
  round: string
  value: string
  onChange: (value: string) => void
  subtitle: string
  showBrandTheme: boolean
}) {
  return (
    <div className="mt-4 p-4 border border-accent/30 rounded-lg bg-accent/5">
      <label className="block text-sm font-medium text-light mb-2 flex items-center gap-2">
        <svg className="w-4 h-4 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        What happened in the {round} Interview?{" "}
        <span className={showBrandTheme ? "text-[#D91035]" : "text-red-500"}>*</span>
      </label>
      <select
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-border bg-primary-lighter px-3 py-2 text-sm text-light focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
      >
        <option value="" disabled>Select an outcome...</option>
        <option value="COMPLETED">Completed</option>
        <option value="CANCELLED">Cancelled</option>
        <option value="NO_SHOW">No Show</option>
      </select>
      <p className="text-xs text-muted mt-2">{subtitle}</p>
    </div>
  )
}

export function doesTransitionRequireModal(currentStatus: string, newStatus: string): boolean {
  if (newStatus === "SELECTED") return true
  if (newStatus === "REJECTED" || newStatus === "BACKED_OUT") return true
  if (getInterviewRoundForStatus(newStatus) !== null) return true
  return requiresPreviousInterviewOutcome(currentStatus) !== ""
}

export default function ApplicationStatusModals({
  pendingTransition,
  showBrandTheme = false,
  isAdmin = false,
  associatePartners = [],
  isSubmitting = false,
  onConfirm,
  onCancel,
}: ApplicationStatusModalsProps) {
  const [offeredCTC, setOfferedCTC] = useState("")
  const [expectedJoiningDate, setExpectedJoiningDate] = useState("")
  const [associatePartnerId, setAssociatePartnerId] = useState("")
  const [reason, setReason] = useState("")
  const [interviewDate, setInterviewDate] = useState("")
  const [interviewTime, setInterviewTime] = useState("")
  const [interviewMode, setInterviewMode] = useState("ONLINE")
  const [meetingLink, setMeetingLink] = useState("")
  const [outcome, setOutcome] = useState("")
  const [validationError, setValidationError] = useState<string | null>(null)

  if (!pendingTransition) return null

  const { appId, currentStatus, newStatus, candidateName } = pendingTransition
  const previousRound = requiresPreviousInterviewOutcome(currentStatus)
  const requiresOutcome = previousRound !== ""
  const targetInterviewRound = getInterviewRoundForStatus(newStatus)

  const overlayClass = "fixed inset-0 z-50 flex items-start justify-center pt-12 p-4 bg-black/50"
  const scheduleOverlayClass = "fixed inset-0 z-50 flex items-start justify-center pt-12 p-4"
  const cardClass = `${showBrandTheme ? "bg-[#FFFFFF]" : "bg-primary"} border border-border rounded-xl shadow-2xl w-full flex flex-col max-h-[calc(100vh-96px)]`
  const footerClass = `p-6 border-t border-border ${showBrandTheme ? "bg-[#F5F5F5]" : "bg-primary-lighter"} flex justify-end gap-3 shrink-0 rounded-b-xl`
  const cancelBtnClass = `px-4 py-2 border border-border rounded-md text-sm font-medium text-light transition-colors ${showBrandTheme ? "bg-[#FFFFFF] hover:bg-[#F5F5F5]" : "bg-primary hover:bg-border"}`

  if (newStatus === "SELECTED") {
    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault()
      const parsedCTC = parseFloat(offeredCTC)
      if (!Number.isFinite(parsedCTC) || parsedCTC <= 0 || !expectedJoiningDate) {
        setValidationError("Valid Final Offered CTC and Expected Joining Date are required.")
        return
      }
      if (requiresOutcome && !outcome) {
        setValidationError("Please select the outcome of the scheduled interview.")
        return
      }
      setValidationError(null)
      onConfirm(appId, "SELECTED", {
        offeredCTC: parsedCTC,
        expectedJoiningDate: new Date(expectedJoiningDate).toISOString(),
        ...(isAdmin ? { associatePartnerId: associatePartnerId || null } : {}),
        ...(requiresOutcome ? { interviewOutcome: outcome } : {}),
      })
    }

    return (
      <div className={overlayClass} style={{ backdropFilter: "blur(4px)" }}>
        <div className={`${cardClass} max-w-md`}>
          <div className="p-6 border-b border-border shrink-0">
            <h3 className="text-xl font-bold text-light">Candidate Selected</h3>
            <p className="text-sm text-accent font-medium mt-1">{candidateName}</p>
            <p className="text-sm text-muted mt-1">Please provide the final offer details to proceed.</p>
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
            <form id="selected-status-form" onSubmit={handleSubmit} className="space-y-4">
              {validationError && (
                <p className="text-xs font-medium text-[#D91035] bg-[#D91035]/10 border border-[#D91035]/25 rounded-md px-3 py-2">
                  {validationError}
                </p>
              )}
              <div>
                <label className="block text-sm font-medium text-light mb-1">Final Offered CTC</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={offeredCTC}
                  onChange={(e) => setOfferedCTC(e.target.value)}
                  className="w-full rounded-md border border-border bg-primary-lighter px-3 py-2 text-sm text-light focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  placeholder="e.g. 1500000"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-light mb-1">Expected Joining Date</label>
                <input
                  type="date"
                  required
                  value={expectedJoiningDate}
                  onChange={(e) => setExpectedJoiningDate(e.target.value)}
                  className="w-full rounded-md border border-border bg-primary-lighter px-3 py-2 text-sm text-light focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>
              {isAdmin && (
                <div>
                  <label className="block text-sm font-medium text-light mb-1">
                    Associate Partner Allocation
                  </label>
                  <select
                    value={associatePartnerId}
                    onChange={(e) => setAssociatePartnerId(e.target.value)}
                    className="w-full rounded-md border border-border bg-primary-lighter px-3 py-2 text-sm text-light focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  >
                    <option value="">No Associate Partner</option>
                    {associatePartners.map((partner) => (
                      <option key={partner.id} value={partner.id}>
                        {partner.name ? `${partner.name} (${partner.email})` : partner.email}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-muted mt-1">
                    Allocate the operations share to a single Associate Partner, or leave unallocated for Talentonus.
                  </p>
                </div>
              )}
              {requiresOutcome && (
                <InterviewOutcomeField
                  round={previousRound}
                  value={outcome}
                  onChange={setOutcome}
                  subtitle="The candidate is currently in an interview stage. You must select the outcome of the interview before changing their status."
                  showBrandTheme={showBrandTheme}
                />
              )}
            </form>
          </div>
          <div className={footerClass}>
            <button type="button" onClick={onCancel} disabled={isSubmitting} className={cancelBtnClass}>
              Cancel
            </button>
            <button
              type="submit"
              form="selected-status-form"
              disabled={isSubmitting}
              className="px-4 py-2 bg-accent text-primary rounded-md text-sm font-bold hover:bg-accent-hover transition-colors disabled:opacity-50"
            >
              Confirm Selected
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (newStatus === "REJECTED" || newStatus === "BACKED_OUT") {
    const isRejected = newStatus === "REJECTED"
    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault()
      const trimmedReason = reason.trim()
      if (!trimmedReason) {
        setValidationError("A reason is required.")
        return
      }
      if (requiresOutcome && !outcome) {
        setValidationError("Please select the outcome of the scheduled interview.")
        return
      }
      setValidationError(null)
      onConfirm(appId, newStatus, {
        statusChangeReason: trimmedReason,
        ...(requiresOutcome ? { interviewOutcome: outcome } : {}),
      })
    }

    return (
      <div className={overlayClass} style={{ backdropFilter: "blur(4px)" }}>
        <div className={`${cardClass} max-w-md`}>
          <div className="p-6 border-b border-border shrink-0">
            <h3 className="text-xl font-bold text-light">
              {isRejected ? "Reject Candidate" : "Back Out Candidate"}
            </h3>
            <p className="text-sm text-accent font-medium mt-2">{candidateName}</p>
            <p className="text-sm text-muted mt-1">
              Please provide a reason for {isRejected ? "rejecting" : "backing out"} this candidate.
            </p>
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
            <form id="reason-status-form" onSubmit={handleSubmit} className="space-y-4">
              {validationError && (
                <p className="text-xs font-medium text-[#D91035] bg-[#D91035]/10 border border-[#D91035]/25 rounded-md px-3 py-2">
                  {validationError}
                </p>
              )}
              <div>
                <textarea
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className={`w-full rounded-md border border-border bg-primary-lighter px-3 py-2 text-sm text-light focus:outline-none focus:ring-1 min-h-[100px] resize-y custom-scrollbar ${
                    showBrandTheme
                      ? "focus:border-[#D91035] focus:ring-[#D91035]"
                      : "focus:border-red-500 focus:ring-red-500"
                  }`}
                  placeholder={`Enter ${isRejected ? "rejection" : "back out"} reason...`}
                />
              </div>
              {requiresOutcome && (
                <InterviewOutcomeField
                  round={previousRound}
                  value={outcome}
                  onChange={setOutcome}
                  subtitle="The candidate is currently in an interview stage. You must select the outcome of the interview before changing their status."
                  showBrandTheme={showBrandTheme}
                />
              )}
            </form>
          </div>
          <div className={footerClass}>
            <button type="button" onClick={onCancel} disabled={isSubmitting} className={cancelBtnClass}>
              Cancel
            </button>
            <button
              type="submit"
              form="reason-status-form"
              disabled={isSubmitting}
              className={`px-4 py-2 rounded-md text-sm font-bold transition-colors disabled:opacity-50 ${
                showBrandTheme
                  ? "bg-[#D91035] text-[#F5F5F5] hover:opacity-90"
                  : "bg-red-600 text-white hover:bg-red-700"
              }`}
            >
              {isRejected ? "Reject Candidate" : "Back Out Candidate"}
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (targetInterviewRound !== null) {
    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault()
      if (!interviewDate || !interviewTime || !interviewMode) {
        setValidationError("Please fill out all required fields.")
        return
      }
      if (requiresOutcome && !outcome) {
        setValidationError("Please select the outcome of the scheduled interview.")
        return
      }
      const combinedDate = new Date(`${interviewDate}T${interviewTime}`)
      if (isNaN(combinedDate.getTime())) {
        setValidationError("Please enter a valid interview date and time.")
        return
      }
      setValidationError(null)
      onConfirm(appId, newStatus, {
        interviewData: {
          interviewDate: combinedDate.toISOString(),
          mode: interviewMode,
          round: targetInterviewRound,
          meetingLink,
        },
        ...(requiresOutcome ? { interviewOutcome: outcome } : {}),
      })
    }

    return (
      <div
        className={scheduleOverlayClass}
        style={{
          backgroundColor: "rgba(245, 245, 245, 0.75)",
          backdropFilter: "blur(10px)",
          WebkitBackdropFilter: "blur(10px)",
        }}
      >
        <div className={`${cardClass} max-w-lg`}>
          <div className="p-6 border-b border-border shrink-0">
            <h3 className="text-xl font-bold text-light">Schedule Interview</h3>
            <p className="text-sm text-accent font-medium mt-2">{candidateName}</p>
            <p className="text-sm text-muted mt-1">
              Please provide the interview details to proceed to {newStatus.replace(/_/g, " ")}.
            </p>
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
            <form id="interview-status-form" onSubmit={handleSubmit} className="space-y-4">
              {validationError && (
                <p className="text-xs font-medium text-[#D91035] bg-[#D91035]/10 border border-[#D91035]/25 rounded-md px-3 py-2">
                  {validationError}
                </p>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-light mb-1">
                    Interview Date <span className={showBrandTheme ? "text-[#D91035]" : "text-red-500"}>*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={interviewDate}
                    onChange={(e) => setInterviewDate(e.target.value)}
                    className="w-full rounded-md border border-border bg-primary-lighter px-3 py-2 text-sm text-light focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-light mb-1">
                    Interview Time <span className={showBrandTheme ? "text-[#D91035]" : "text-red-500"}>*</span>
                  </label>
                  <input
                    type="time"
                    required
                    value={interviewTime}
                    onChange={(e) => setInterviewTime(e.target.value)}
                    className="w-full rounded-md border border-border bg-primary-lighter px-3 py-2 text-sm text-light focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-light mb-1">
                    Interview Mode <span className={showBrandTheme ? "text-[#D91035]" : "text-red-500"}>*</span>
                  </label>
                  <select
                    required
                    value={interviewMode}
                    onChange={(e) => setInterviewMode(e.target.value)}
                    className="w-full rounded-md border border-border bg-primary-lighter px-3 py-2 text-sm text-light focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  >
                    <option value="ONLINE">Online</option>
                    <option value="OFFLINE">Offline</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-light mb-1">
                    Interview Round <span className={showBrandTheme ? "text-[#D91035]" : "text-red-500"}>*</span>
                  </label>
                  <select
                    required
                    value={targetInterviewRound}
                    disabled
                    className={`w-full rounded-md border border-border px-3 py-2 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent ${
                      showBrandTheme ? "bg-[#F5F5F5] text-[#676767]" : "bg-primary-lighter text-light bg-gray-800"
                    }`}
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
                  value={meetingLink}
                  onChange={(e) => setMeetingLink(e.target.value)}
                  className="w-full rounded-md border border-border bg-primary-lighter px-3 py-2 text-sm text-light focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                  placeholder="https://meet.google.com/..."
                />
              </div>
              {requiresOutcome && (
                <InterviewOutcomeField
                  round={previousRound}
                  value={outcome}
                  onChange={setOutcome}
                  subtitle="The candidate is currently in an interview stage. You must select the outcome of the interview before changing their status."
                  showBrandTheme={showBrandTheme}
                />
              )}
            </form>
          </div>
          <div className={footerClass}>
            <button type="button" onClick={onCancel} disabled={isSubmitting} className={cancelBtnClass}>
              Cancel
            </button>
            <button
              type="submit"
              form="interview-status-form"
              disabled={isSubmitting}
              className="px-4 py-2 bg-accent text-primary rounded-md text-sm font-bold hover:bg-accent-hover transition-colors disabled:opacity-50"
            >
              Schedule Interview
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (requiresOutcome) {
    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault()
      if (!outcome) {
        setValidationError("Please select the outcome of the scheduled interview.")
        return
      }
      setValidationError(null)
      onConfirm(appId, newStatus, { interviewOutcome: outcome })
    }

    return (
      <div className={overlayClass} style={{ backdropFilter: "blur(4px)" }}>
        <div className={`${cardClass} max-w-md`}>
          <div className="p-6 border-b border-border shrink-0">
            <h3 className="text-xl font-bold text-light">Interview Outcome Required</h3>
            <p className="text-sm text-accent font-medium mt-2">{candidateName}</p>
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
            <form id="outcome-status-form" onSubmit={handleSubmit} className="space-y-4">
              {validationError && (
                <p className="text-xs font-medium text-[#D91035] bg-[#D91035]/10 border border-[#D91035]/25 rounded-md px-3 py-2">
                  {validationError}
                </p>
              )}
              <InterviewOutcomeField
                round={previousRound}
                value={outcome}
                onChange={setOutcome}
                subtitle={`The candidate is currently in an interview stage. You must select the outcome of the interview before changing their status to ${newStatus.replace(/_/g, " ")}.`}
                showBrandTheme={showBrandTheme}
              />
            </form>
          </div>
          <div className={footerClass}>
            <button type="button" onClick={onCancel} disabled={isSubmitting} className={cancelBtnClass}>
              Cancel
            </button>
            <button
              type="submit"
              form="outcome-status-form"
              disabled={isSubmitting}
              className="px-4 py-2 bg-accent text-primary rounded-md text-sm font-bold hover:bg-accent-hover transition-colors disabled:opacity-50"
            >
              Continue Move
            </button>
          </div>
        </div>
      </div>
    )
  }

  return null
}
