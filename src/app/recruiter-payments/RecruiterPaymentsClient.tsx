"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { Lock, ArrowLeftRight, History } from "lucide-react"
import {
  calculateOperationsShare,
  calculateSharesFromPlacementValue,
} from "@/lib/payoutCalculations"
import {
  markRecruiterPaid,
  markOperationsSharePaid,
  reassignPlacementRecruiter,
  reassignOperationsPartner,
} from "./actions"

type RecruiterOption = {
  id: string
  name: string | null
  email: string
  role: string
  commissionPercentage: number | null
}

type AssociatePartnerOption = {
  id: string
  name: string | null
  email: string
}

export default function RecruiterPaymentsClient({
  placements,
  operationsPayouts,
  unallocatedPlacements,
  eligibleRecruiters = [],
  associatePartners = [],
  auditLogs,
  isAdmin,
  useBrandTheme = false,
}: {
  placements: any[]
  operationsPayouts?: any[]
  unallocatedPlacements?: any[]
  eligibleRecruiters?: RecruiterOption[]
  associatePartners?: AssociatePartnerOption[]
  auditLogs?: any[]
  isAdmin: boolean
  useBrandTheme?: boolean
}) {
  const showBrandTheme = isAdmin || useBrandTheme
  const [isProcessing, setIsProcessing] = useState<string | null>(null)
  const [validationModal, setValidationModal] = useState<any | null>(null)
  const [activeTab, setActiveTab] = useState<"recruiter" | "operations" | "audit">(
    isAdmin ? "recruiter" : "operations"
  )
  const [feedback, setFeedback] = useState<{ text: string; type: "success" | "error" } | null>(null)

  const [operationsPayoutsState, setOperationsPayoutsState] = useState<any[]>(operationsPayouts ?? [])
  const [unallocatedPlacementsState, setUnallocatedPlacementsState] = useState<any[]>(unallocatedPlacements ?? [])
  const [auditLogsState, setAuditLogsState] = useState<any[]>(auditLogs ?? [])
  const [operationsLoaded, setOperationsLoaded] = useState<boolean>(operationsPayouts !== undefined)
  const [auditLoaded, setAuditLoaded] = useState<boolean>(auditLogs !== undefined)
  const [loadingTab, setLoadingTab] = useState<"operations" | "audit" | null>(null)
  const [tabError, setTabError] = useState<string | null>(null)
  const tabAbortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => {
      tabAbortRef.current?.abort()
    }
  }, [])

  const loadTabData = useCallback(async (tab: "operations" | "audit") => {
    tabAbortRef.current?.abort()
    const controller = new AbortController()
    tabAbortRef.current = controller

    setLoadingTab(tab)
    setTabError(null)

    try {
      const res = await fetch(`/api/recruiter-payments/tab-data?tab=${tab}`, {
        signal: controller.signal,
        cache: "no-store",
      })
      if (!res.ok) {
        const err = await res.json().catch(() => null)
        throw new Error(err?.error || `Failed to load ${tab} data`)
      }
      const data = await res.json()
      if (controller.signal.aborted) return

      if (tab === "operations") {
        setOperationsPayoutsState(data.operationsPayouts ?? [])
        setUnallocatedPlacementsState(data.unallocatedPlacements ?? [])
        setOperationsLoaded(true)
      } else {
        setAuditLogsState(data.auditLogs ?? [])
        setAuditLoaded(true)
      }
    } catch (e: unknown) {
      if (e instanceof DOMException && e.name === "AbortError") {
        return
      }
      if (!controller.signal.aborted) {
        setTabError(e instanceof Error ? e.message : `Failed to load ${tab} data`)
      }
    } finally {
      if (tabAbortRef.current === controller) {
        setLoadingTab(null)
      }
    }
  }, [])

  const handleTabChange = (tab: "recruiter" | "operations" | "audit") => {
    if (!isAdmin && tab !== "operations") return
    setActiveTab(tab)
    setTabError(null)
    if (tab === "operations" && !operationsLoaded) {
      void loadTabData("operations")
    } else if (tab === "audit" && isAdmin && !auditLoaded) {
      void loadTabData("audit")
    }
  }

  const refreshSecondaryTabsAfterMutation = () => {
    setOperationsLoaded(false)
    setAuditLoaded(false)
    if (activeTab === "operations") {
      void loadTabData("operations")
    } else if (activeTab === "audit" && isAdmin) {
      void loadTabData("audit")
    }
  }

  const [recruiterModal, setRecruiterModal] = useState<{ placement: any; selectedRecruiterId: string } | null>(null)
  const [opsModal, setOpsModal] = useState<{
    placementId: string
    candidateName: string
    companyName: string
    currentPartnerId: string
    currentPartnerName: string
    opsShareAmount: number
    selectedPartnerId: string
  } | null>(null)

  const router = useRouter()

  const showToast = (text: string, type: "success" | "error") => {
    setFeedback({ text, type })
    setTimeout(() => setFeedback(null), 4000)
  }

  const handleMarkPaidClick = (p: any) => {
    if (p.application?.status === "SELECTED") {
      setValidationModal(p)
      return
    }
    void processPayment(p.id)
  }

  const processPayment = async (id: string) => {
    setIsProcessing(id)
    try {
      await markRecruiterPaid(id)
      showToast("Recruiter payout marked as Paid.", "success")
      refreshSecondaryTabsAfterMutation()
      router.refresh()
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : "Failed to mark as paid", "error")
    } finally {
      setIsProcessing(null)
    }
  }

  const handleOperationsMarkPaidClick = (op: any) => {
    if (op.placement?.application?.status === "SELECTED") {
      setValidationModal({
        candidate: { firstName: op.candidateName, lastName: "" },
        company: { name: op.companyName },
      })
      return
    }
    void processOperationsPayment(op.id)
  }

  const processOperationsPayment = async (id: string) => {
    setIsProcessing(id)
    try {
      await markOperationsSharePaid(id)
      showToast("Operations Share Payout marked as Paid.", "success")
      refreshSecondaryTabsAfterMutation()
      router.refresh()
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : "Failed to mark as paid", "error")
    } finally {
      setIsProcessing(null)
    }
  }

  const openRecruiterReassignModal = (p: any) => {
    const hasActiveCurrent = eligibleRecruiters.some((r) => r.id === p.recruiterId)
    setRecruiterModal({
      placement: p,
      selectedRecruiterId: hasActiveCurrent ? p.recruiterId || "" : "",
    })
  }

  const handleRecruiterReassignConfirm = async () => {
    if (!recruiterModal) return
    const { placement, selectedRecruiterId } = recruiterModal
    if (!selectedRecruiterId || selectedRecruiterId === placement.recruiterId) {
      showToast("Please select a different Recruiter.", "error")
      return
    }
    setIsProcessing(`recruiter-${placement.id}`)
    try {
      await reassignPlacementRecruiter(placement.id, selectedRecruiterId)
      setRecruiterModal(null)
      showToast("Recruiter payout reassigned successfully.", "success")
      refreshSecondaryTabsAfterMutation()
      router.refresh()
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : "Failed to reassign recruiter", "error")
    } finally {
      setIsProcessing(null)
    }
  }

  const openOpsReassignModal = (op: any) => {
    if (!op.placementId) {
      showToast("Cannot reassign an unlinked operations payout.", "error")
      return
    }
    setOpsModal({
      placementId: op.placementId,
      candidateName: op.candidateName,
      companyName: op.companyName,
      currentPartnerId: op.associatePartnerId || "",
      currentPartnerName: op.associatePartner?.name || op.associatePartner?.email || "N/A",
      opsShareAmount: op.amount,
      selectedPartnerId: op.associatePartnerId || "",
    })
  }

  const openOpsAllocateModal = (p: any) => {
    const candidateName = `${p.candidate?.firstName || ""} ${p.candidate?.lastName || ""}`.trim()
    setOpsModal({
      placementId: p.id,
      candidateName,
      companyName: p.company?.name || "Unknown Company",
      currentPartnerId: "",
      currentPartnerName: "No Associate Partner",
      opsShareAmount: calculateOperationsShare(p.talentonusShare || 0),
      selectedPartnerId: "",
    })
  }

  const handleOpsReassignConfirm = async () => {
    if (!opsModal) return
    if (opsModal.selectedPartnerId === opsModal.currentPartnerId) {
      showToast("Please select a different Associate Partner allocation.", "error")
      return
    }
    setIsProcessing(`ops-${opsModal.placementId}`)
    try {
      await reassignOperationsPartner(opsModal.placementId, opsModal.selectedPartnerId || null)
      setOpsModal(null)
      showToast("Associate Partner allocation updated successfully.", "success")
      refreshSecondaryTabsAfterMutation()
      router.refresh()
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : "Failed to update Associate Partner allocation", "error")
    } finally {
      setIsProcessing(null)
    }
  }

  const formatUserLabel = (u: { name?: string | null; email?: string | null } | null | undefined) => {
    if (!u) return "No Associate Partner"
    return u.name ? `${u.name}` : u.email || "Unknown"
  }

  const selectedRecruiterPreview = recruiterModal
    ? eligibleRecruiters.find((r) => r.id === recruiterModal.selectedRecruiterId)
    : null
  const previewRecruiterCalc =
    recruiterModal && selectedRecruiterPreview
      ? calculateSharesFromPlacementValue(
          recruiterModal.placement.placementValue,
          selectedRecruiterPreview.commissionPercentage || 0
        )
      : null
  const previewRecruiterShare = previewRecruiterCalc?.recruiterShare ?? null
  const previewTalentonusShare = previewRecruiterCalc?.talentonusShare ?? null
  const previewOperationsShare = previewRecruiterCalc?.operationsShareAmount ?? null

  return (
    <>
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-4 right-4 z-50 px-5 py-3 rounded-xl shadow-2xl border font-bold text-sm animate-fade-in ${
            feedback.type === "success"
              ? "bg-[#FFFFFF] text-[#0D0D0D] border-[#0D0D0D]/15 border-l-4 border-l-[#D91035]"
              : "bg-[#FFFFFF] text-[#D91035] border-[#D91035]/40"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="flex flex-wrap gap-3 mb-4">
        {isAdmin && (
          <button
            onClick={() => handleTabChange("recruiter")}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${
              activeTab === "recruiter"
                ? "bg-accent text-primary"
                : "bg-primary border border-border text-light hover:border-accent hover:text-accent"
            }`}
          >
            Recruiter Payouts
          </button>
        )}
        <button
          onClick={() => handleTabChange("operations")}
          className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${
            activeTab === "operations"
              ? "bg-accent text-primary"
              : "bg-primary border border-border text-light hover:border-accent hover:text-accent"
          }`}
        >
          Operations Share Payouts
        </button>
        {isAdmin && (
          <button
            onClick={() => handleTabChange("audit")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-bold transition-colors ${
              activeTab === "audit"
                ? "bg-accent text-primary"
                : "bg-primary border border-border text-light hover:border-accent hover:text-accent"
            }`}
          >
            <History className="w-4 h-4" />
            Allocation Audit Trail
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-primary-lighter shadow-lg">
        <div className="overflow-x-auto">
          {isAdmin && activeTab === "recruiter" && (
            <table className="min-w-full divide-y divide-border">
              <thead className="bg-primary-lighter/50">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Recruiter Name</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Candidate & Company</th>
                  {isAdmin && (
                    <th className="px-6 py-4 text-right text-xs font-semibold text-muted uppercase tracking-wider">Placement Value</th>
                  )}
                  <th className="px-6 py-4 text-right text-xs font-semibold text-muted uppercase tracking-wider">Recruiter Share</th>
                  <th className="px-6 py-4 text-center text-xs font-semibold text-muted uppercase tracking-wider">Payment Status</th>
                  <th className="px-6 py-4 text-center text-xs font-semibold text-muted uppercase tracking-wider">Payment Date</th>
                  <th className="px-6 py-4 text-right text-xs font-semibold text-muted uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {placements.map((p) => (
                  <tr key={p.id} className="hover:bg-primary/50 transition-colors">
                    <td className="whitespace-nowrap px-6 py-4 text-sm font-bold text-light">
                      {p.recruiter ? p.recruiter.name || p.recruiter.email : "N/A"}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4">
                      <div className="text-sm font-bold text-light">
                        {p.candidate.firstName} {p.candidate.lastName}
                      </div>
                      <div className="text-xs text-muted mt-1">{p.company.name}</div>
                    </td>
                    {isAdmin && (
                      <td className="whitespace-nowrap px-6 py-4 text-right text-sm text-accent font-bold">
                        ₹{p.placementValue.toLocaleString("en-IN")}
                      </td>
                    )}
                    <td
                      className={`whitespace-nowrap px-6 py-4 text-right text-sm font-bold ${
                        showBrandTheme ? "text-[#0D0D0D]" : "text-yellow-400"
                      }`}
                    >
                      ₹{p.recruiterShare.toLocaleString("en-IN")}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-center">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase border ${
                          showBrandTheme
                            ? p.recruiterPaymentStatus === "PAID"
                              ? "bg-[#0D0D0D]/5 text-[#0D0D0D] border-[#0D0D0D]/20"
                              : "bg-[#D91035]/10 text-[#D91035] border-[#D91035]/25"
                            : p.recruiterPaymentStatus === "PAID"
                              ? "bg-green-900/20 text-green-400 border-green-800/30"
                              : "bg-orange-900/20 text-orange-400 border-orange-800/30"
                        }`}
                      >
                        {p.recruiterPaymentStatus}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-center text-sm text-light">
                      {p.recruiterPaidDate ? new Date(p.recruiterPaidDate).toLocaleDateString() : "-"}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-right">
                      {isAdmin && p.recruiterPaymentStatus === "PENDING" ? (
                        <div className="inline-flex items-center gap-2 justify-end">
                          <button
                            type="button"
                            onClick={() => openRecruiterReassignModal(p)}
                            disabled={isProcessing === p.id || isProcessing === `recruiter-${p.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#FFFFFF] border border-[#0D0D0D]/20 text-[#0D0D0D] text-xs font-semibold rounded-lg hover:border-[#D91035] hover:text-[#D91035] transition-colors disabled:opacity-50"
                          >
                            <ArrowLeftRight className="w-3 h-3" />
                            Reassign
                          </button>
                          <button
                            onClick={() => handleMarkPaidClick(p)}
                            disabled={isProcessing === p.id}
                            className="px-3 py-1.5 bg-accent/10 border border-accent/20 text-accent text-xs font-bold rounded-lg hover:bg-accent hover:text-primary transition-colors disabled:opacity-50"
                          >
                            {isProcessing === p.id ? "Processing..." : "Mark as Paid"}
                          </button>
                        </div>
                      ) : p.recruiterPaymentStatus === "PENDING" ? (
                        <span className="text-xs text-muted">Admin Only</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#676767] bg-[#F5F5F5] border border-[#0D0D0D]/10">
                          <Lock className="w-3 h-3" />
                          Paid (Locked)
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {placements.length === 0 && (
                  <tr>
                    <td colSpan={isAdmin ? 7 : 6} className="px-6 py-12 text-sm text-muted text-center">
                      No recruiter placements found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}

          {activeTab === "operations" && (
            loadingTab === "operations" ? (
              <div className="p-8 space-y-3 animate-pulse" aria-busy="true">
                <div className="h-4 w-48 rounded bg-[#0D0D0D]/10" />
                <div className="h-10 w-full rounded-lg bg-[#F5F5F5]" />
                <div className="h-10 w-full rounded-lg bg-[#F5F5F5]" />
                <div className="h-10 w-full rounded-lg bg-[#F5F5F5]" />
              </div>
            ) : tabError && !operationsLoaded ? (
              <div className="px-6 py-12 text-center space-y-3">
                <p className="text-sm font-medium text-[#D91035]">{tabError}</p>
                <button
                  type="button"
                  onClick={() => void loadTabData("operations")}
                  className="px-4 py-2 rounded-lg border border-[#D91035]/30 text-xs font-semibold text-[#D91035] hover:bg-[#D91035]/5 transition-colors"
                >
                  Retry
                </button>
              </div>
            ) : (
            <table className="min-w-full divide-y divide-border">
              <thead className="bg-primary-lighter/50">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Partner Name</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Candidate & Company</th>
                  <th className="px-6 py-4 text-right text-xs font-semibold text-muted uppercase tracking-wider">Operations Share</th>
                  <th className="px-6 py-4 text-center text-xs font-semibold text-muted uppercase tracking-wider">Payment Status</th>
                  <th className="px-6 py-4 text-center text-xs font-semibold text-muted uppercase tracking-wider">Payment Date</th>
                  <th className="px-6 py-4 text-right text-xs font-semibold text-muted uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {operationsPayoutsState.map((op) => (
                  <tr key={op.id} className="hover:bg-primary/50 transition-colors">
                    <td className="whitespace-nowrap px-6 py-4 text-sm font-bold text-light">
                      {op.associatePartner?.name || op.associatePartner?.email || "N/A"}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4">
                      <div className="text-sm font-bold text-light">{op.candidateName}</div>
                      <div className="text-xs text-muted mt-1">{op.companyName}</div>
                    </td>
                    <td
                      className={`whitespace-nowrap px-6 py-4 text-right text-sm font-bold ${
                        showBrandTheme ? "text-[#0D0D0D]" : "text-yellow-400"
                      }`}
                    >
                      ₹{op.amount.toLocaleString("en-IN")}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-center">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase border ${
                          showBrandTheme
                            ? op.status === "PAID"
                              ? "bg-[#0D0D0D]/5 text-[#0D0D0D] border-[#0D0D0D]/20"
                              : "bg-[#D91035]/10 text-[#D91035] border-[#D91035]/25"
                            : op.status === "PAID"
                              ? "bg-green-900/20 text-green-400 border-green-800/30"
                              : "bg-orange-900/20 text-orange-400 border-orange-800/30"
                        }`}
                      >
                        {op.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-center text-sm text-light">
                      {op.paidDate ? new Date(op.paidDate).toLocaleDateString() : "-"}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-right">
                      {isAdmin && op.status === "PENDING" ? (
                        <div className="inline-flex items-center gap-2 justify-end">
                          {op.placementId && (
                            <button
                              type="button"
                              onClick={() => openOpsReassignModal(op)}
                              disabled={isProcessing === op.id || isProcessing === `ops-${op.placementId}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#FFFFFF] border border-[#0D0D0D]/20 text-[#0D0D0D] text-xs font-semibold rounded-lg hover:border-[#D91035] hover:text-[#D91035] transition-colors disabled:opacity-50"
                            >
                              <ArrowLeftRight className="w-3 h-3" />
                              Reassign
                            </button>
                          )}
                          <button
                            onClick={() => handleOperationsMarkPaidClick(op)}
                            disabled={isProcessing === op.id}
                            className="px-3 py-1.5 bg-accent/10 border border-accent/20 text-accent text-xs font-bold rounded-lg hover:bg-accent hover:text-primary transition-colors disabled:opacity-50"
                          >
                            {isProcessing === op.id ? "Processing..." : "Mark as Paid"}
                          </button>
                        </div>
                      ) : op.status === "PENDING" ? (
                        <span className="text-xs text-muted">Admin Only</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#676767] bg-[#F5F5F5] border border-[#0D0D0D]/10">
                          <Lock className="w-3 h-3" />
                          Paid (Locked)
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {operationsPayoutsState.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-sm text-muted text-center">
                      No operations payouts found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            )
          )}

          {isAdmin && activeTab === "audit" && (
            loadingTab === "audit" ? (
              <div className="p-8 space-y-3 animate-pulse" aria-busy="true">
                <div className="h-4 w-48 rounded bg-[#0D0D0D]/10" />
                <div className="h-10 w-full rounded-lg bg-[#F5F5F5]" />
                <div className="h-10 w-full rounded-lg bg-[#F5F5F5]" />
                <div className="h-10 w-full rounded-lg bg-[#F5F5F5]" />
              </div>
            ) : tabError && !auditLoaded ? (
              <div className="px-6 py-12 text-center space-y-3">
                <p className="text-sm font-medium text-[#D91035]">{tabError}</p>
                <button
                  type="button"
                  onClick={() => void loadTabData("audit")}
                  className="px-4 py-2 rounded-lg border border-[#D91035]/30 text-xs font-semibold text-[#D91035] hover:bg-[#D91035]/5 transition-colors"
                >
                  Retry
                </button>
              </div>
            ) : (
            <table className="min-w-full divide-y divide-border">
              <thead className="bg-primary-lighter/50">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Date & Time</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Placement</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Change Type</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Allocation Change</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Amount Change</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Admin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {auditLogsState.map((log) => {
                  const candidateFullName = log.placement?.candidate
                    ? `${log.placement.candidate.firstName} ${log.placement.candidate.lastName || ""}`.trim()
                    : log.placementId
                  const companyName = log.placement?.company?.name || ""
                  const isRecruiterChange = log.actionType === "RECRUITER_REASSIGNED"

                  return (
                    <tr key={log.id} className="hover:bg-primary/50 transition-colors">
                      <td className="whitespace-nowrap px-6 py-4 text-xs text-muted">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4">
                        <div className="text-sm font-bold text-light">{candidateFullName}</div>
                        <div className="text-xs text-muted mt-0.5">{companyName}</div>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4">
                        <span className="inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase bg-[#F5F5F5] text-[#0D0D0D] border border-[#0D0D0D]/15">
                          {log.actionType.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-xs text-light">
                        {isRecruiterChange ? (
                          <span>
                            {formatUserLabel(log.previousRecruiter)} &rarr;{" "}
                            <span className="font-bold">{formatUserLabel(log.newRecruiter)}</span>
                          </span>
                        ) : (
                          <span>
                            {formatUserLabel(log.previousAssociatePartner)} &rarr;{" "}
                            <span className="font-bold">{formatUserLabel(log.newAssociatePartner)}</span>
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-xs text-light">
                        {isRecruiterChange ? (
                          <div>
                            <div>
                              Recruiter: ₹{(log.previousRecruiterShare ?? 0).toLocaleString("en-IN")} &rarr; ₹
                              {(log.newRecruiterShare ?? 0).toLocaleString("en-IN")}
                            </div>
                            {log.previousOperationsShare !== log.newOperationsShare && (
                              <div className="text-muted mt-0.5">
                                Ops Share: ₹{(log.previousOperationsShare ?? 0).toLocaleString("en-IN")} &rarr; ₹
                                {(log.newOperationsShare ?? 0).toLocaleString("en-IN")}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span>
                            ₹{(log.previousOperationsShare ?? 0).toLocaleString("en-IN")} &rarr; ₹
                            {(log.newOperationsShare ?? 0).toLocaleString("en-IN")}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-xs font-medium text-muted">
                        {log.changedBy?.name || log.changedBy?.email || "Admin"}
                      </td>
                    </tr>
                  )
                })}
                {auditLogsState.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-sm text-muted text-center">
                      No allocation changes recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            )
          )}
        </div>
      </div>

      {/* Admin-only Unallocated Placements section inside Operations tab */}
      {isAdmin && activeTab === "operations" && operationsLoaded && unallocatedPlacementsState.length > 0 && (
        <div className="mt-8 overflow-hidden rounded-2xl border border-border bg-primary-lighter shadow-sm">
          <div className="px-6 py-4 border-b border-border flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#0D0D0D]">
                Unallocated Placements (Full Talentonus Stack Retained)
              </h3>
              <p className="text-xs text-[#676767] mt-0.5">
                These placements currently have No Associate Partner assigned. You can allocate an Associate Partner while unclaimed.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border">
              <thead className="bg-primary-lighter/50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-muted uppercase tracking-wider">Candidate & Company</th>
                  <th className="px-6 py-3 text-right text-xs font-semibold text-muted uppercase tracking-wider">Talentonus Stack</th>
                  <th className="px-6 py-3 text-right text-xs font-semibold text-muted uppercase tracking-wider">Available Ops Share (25%)</th>
                  <th className="px-6 py-3 text-right text-xs font-semibold text-muted uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {unallocatedPlacementsState.map((p) => (
                  <tr key={p.id} className="hover:bg-primary/50 transition-colors">
                    <td className="whitespace-nowrap px-6 py-3.5">
                      <div className="text-sm font-bold text-light">
                        {p.candidate?.firstName} {p.candidate?.lastName}
                      </div>
                      <div className="text-xs text-muted">{p.company?.name}</div>
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-right text-sm font-semibold text-[#0D0D0D]">
                      ₹{(p.talentonusShare || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-right text-sm font-bold text-[#D91035]">
                      ₹{calculateOperationsShare(p.talentonusShare || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openOpsAllocateModal(p)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#D91035] text-[#FFFFFF] text-xs font-semibold rounded-lg hover:brightness-90 transition-all"
                      >
                        <ArrowLeftRight className="w-3 h-3" />
                        Allocate Partner
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Reassign Recruiter Confirmation Modal */}
      {isAdmin && recruiterModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-12 p-4 bg-black/50" style={{ backdropFilter: "blur(4px)" }}>
          <div className={`${showBrandTheme ? "bg-[#FFFFFF]" : "bg-primary"} border border-border rounded-xl shadow-2xl w-full max-w-md flex flex-col`}>
            <div className="p-6 border-b border-border shrink-0">
              <h3 className="text-xl font-bold text-light">Reassign Recruiter Payout</h3>
              <p className="text-xs text-muted mt-1">
                {recruiterModal.placement.candidate?.firstName} {recruiterModal.placement.candidate?.lastName} &bull;{" "}
                {recruiterModal.placement.company?.name}
              </p>
            </div>
            <div className="p-6 space-y-4">
              <div className="rounded-lg bg-[#F5F5F5] border border-[#0D0D0D]/10 p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#676767]">Current Recruiter:</span>
                  <span className="font-semibold text-[#0D0D0D]">
                    {recruiterModal.placement.recruiter?.name || recruiterModal.placement.recruiter?.email}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#676767]">Current Recruiter Share:</span>
                  <span className="font-semibold text-[#0D0D0D]">
                    ₹{recruiterModal.placement.recruiterShare.toLocaleString("en-IN")} ({recruiterModal.placement.recruiterCommissionPercentage}%)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#676767]">Total Recruitment Invoice:</span>
                  <span className="font-semibold text-[#0D0D0D]">
                    ₹{recruiterModal.placement.placementValue.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-light mb-1">New Recruiter</label>
                <select
                  value={recruiterModal.selectedRecruiterId}
                  onChange={(e) =>
                    setRecruiterModal((prev) => (prev ? { ...prev, selectedRecruiterId: e.target.value } : null))
                  }
                  className="w-full rounded-md border border-border bg-primary-lighter px-3 py-2 text-sm text-light focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                >
                  {!recruiterModal.selectedRecruiterId && (
                    <option value="" disabled>
                      Select new active recruiter...
                    </option>
                  )}
                  {eligibleRecruiters.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name ? `${r.name} (${r.email})` : r.email} — {r.commissionPercentage || 0}%
                    </option>
                  ))}
                </select>
              </div>

              {previewRecruiterShare !== null && previewTalentonusShare !== null && (
                <div className="rounded-lg border border-[#D91035]/20 bg-[#D91035]/5 p-3 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[#676767]">Recalculated Recruiter Share:</span>
                    <span className="font-bold text-[#0D0D0D]">
                      ₹{previewRecruiterShare.toLocaleString("en-IN")} ({selectedRecruiterPreview?.commissionPercentage || 0}%)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#676767]">Recalculated Talentonus Stack:</span>
                    <span className="font-semibold text-[#0D0D0D]">
                      ₹{previewTalentonusShare.toLocaleString("en-IN")}
                    </span>
                  </div>
                  {recruiterModal.placement.operationsPayout && (
                    <p className="text-[11px] text-[#676767] pt-1">
                      {recruiterModal.placement.operationsPayout.status === "PAID"
                        ? "Operations Share Payout is already Paid and will remain locked and unchanged."
                        : `Pending Operations Share (25%) will update to ₹${(previewOperationsShare ?? 0).toLocaleString("en-IN")}.`}
                    </p>
                  )}
                </div>
              )}
            </div>
            <div className={`p-6 border-t border-border ${showBrandTheme ? "bg-[#F5F5F5]" : "bg-primary-lighter"} flex justify-end gap-3 shrink-0 rounded-b-xl`}>
              <button
                type="button"
                onClick={() => setRecruiterModal(null)}
                disabled={isProcessing !== null}
                className={`px-4 py-2 border border-border rounded-md text-sm font-medium text-light transition-colors ${
                  showBrandTheme ? "bg-[#FFFFFF] hover:bg-[#F5F5F5]" : "bg-primary hover:bg-border"
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRecruiterReassignConfirm}
                disabled={
                  isProcessing !== null ||
                  !recruiterModal.selectedRecruiterId ||
                  recruiterModal.selectedRecruiterId === recruiterModal.placement.recruiterId
                }
                className="px-4 py-2 bg-[#D91035] text-[#FFFFFF] rounded-md text-sm font-bold hover:brightness-90 transition-all disabled:opacity-50"
              >
                {isProcessing ? "Saving..." : "Confirm Reassignment"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reassign / Allocate Associate Partner Confirmation Modal */}
      {isAdmin && opsModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-12 p-4 bg-black/50" style={{ backdropFilter: "blur(4px)" }}>
          <div className={`${showBrandTheme ? "bg-[#FFFFFF]" : "bg-primary"} border border-border rounded-xl shadow-2xl w-full max-w-md flex flex-col`}>
            <div className="p-6 border-b border-border shrink-0">
              <h3 className="text-xl font-bold text-light">
                {opsModal.currentPartnerId ? "Reassign Associate Partner" : "Allocate Associate Partner"}
              </h3>
              <p className="text-xs text-muted mt-1">
                {opsModal.candidateName} &bull; {opsModal.companyName}
              </p>
            </div>
            <div className="p-6 space-y-4">
              <div className="rounded-lg bg-[#F5F5F5] border border-[#0D0D0D]/10 p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#676767]">Current Allocation:</span>
                  <span className="font-semibold text-[#0D0D0D]">{opsModal.currentPartnerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#676767]">Operations Share (25%):</span>
                  <span className="font-semibold text-[#0D0D0D]">
                    ₹{opsModal.opsShareAmount.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-light mb-1">Associate Partner</label>
                <select
                  value={opsModal.selectedPartnerId}
                  onChange={(e) =>
                    setOpsModal((prev) => (prev ? { ...prev, selectedPartnerId: e.target.value } : null))
                  }
                  className="w-full rounded-md border border-border bg-primary-lighter px-3 py-2 text-sm text-light focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                >
                  <option value="">No Associate Partner</option>
                  {associatePartners.map((ap) => (
                    <option key={ap.id} value={ap.id}>
                      {ap.name ? `${ap.name} (${ap.email})` : ap.email}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted mt-2">
                  {opsModal.selectedPartnerId
                    ? `The pending ₹${opsModal.opsShareAmount.toLocaleString("en-IN")} operations share will be allocated exclusively to the selected Associate Partner.`
                    : "Selecting No Associate Partner removes the pending operations payout so the full Talentonus stack remains with Talentonus."}
                </p>
              </div>
            </div>
            <div className={`p-6 border-t border-border ${showBrandTheme ? "bg-[#F5F5F5]" : "bg-primary-lighter"} flex justify-end gap-3 shrink-0 rounded-b-xl`}>
              <button
                type="button"
                onClick={() => setOpsModal(null)}
                disabled={isProcessing !== null}
                className={`px-4 py-2 border border-border rounded-md text-sm font-medium text-light transition-colors ${
                  showBrandTheme ? "bg-[#FFFFFF] hover:bg-[#F5F5F5]" : "bg-primary hover:bg-border"
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleOpsReassignConfirm}
                disabled={isProcessing !== null || opsModal.selectedPartnerId === opsModal.currentPartnerId}
                className="px-4 py-2 bg-[#D91035] text-[#FFFFFF] rounded-md text-sm font-bold hover:brightness-90 transition-all disabled:opacity-50"
              >
                {isProcessing ? "Saving..." : "Confirm Allocation"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Validation Modal */}
      {validationModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-12 p-4 bg-black/50" style={{ backdropFilter: "blur(4px)" }}>
          <div className={`${showBrandTheme ? "bg-[#FFFFFF]" : "bg-primary"} border border-border rounded-xl shadow-2xl w-full max-w-md flex flex-col`}>
            <div className="p-6 border-b border-border shrink-0">
              <h3 className="text-xl font-bold text-light">Candidate Join Confirmation Required</h3>
            </div>
            <div className="p-6">
              <p className="text-sm text-muted">
                Please confirm that{" "}
                <span className="font-bold text-light">
                  &ldquo;{validationModal.candidate.firstName} {validationModal.candidate.lastName}&rdquo;
                </span>{" "}
                has joined <span className="font-bold text-light">&ldquo;{validationModal.company.name}&rdquo;</span>{" "}
                before releasing the payout.
              </p>
            </div>
            <div className={`p-6 border-t border-border ${showBrandTheme ? "bg-[#F5F5F5]" : "bg-primary-lighter"} flex justify-end gap-3 shrink-0 rounded-b-xl`}>
              <button
                type="button"
                onClick={() => setValidationModal(null)}
                className={`px-4 py-2 border border-border rounded-md text-sm font-medium text-light transition-colors ${
                  showBrandTheme ? "bg-[#FFFFFF] hover:bg-[#F5F5F5]" : "bg-primary hover:bg-border"
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => router.push("/applications")}
                className="px-4 py-2 bg-accent text-primary rounded-md text-sm font-bold hover:bg-accent-hover transition-colors"
              >
                Go to Application
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
