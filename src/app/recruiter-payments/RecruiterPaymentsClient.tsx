"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { markRecruiterPaid, markOperationsSharePaid } from "./actions"

export default function RecruiterPaymentsClient({ placements, operationsPayouts, isAdmin, useBrandTheme = false }: { placements: any[], operationsPayouts: any[], isAdmin: boolean, useBrandTheme?: boolean }) {
  const showBrandTheme = isAdmin || useBrandTheme
  const [isProcessing, setIsProcessing] = useState<string | null>(null)
  const [validationModal, setValidationModal] = useState<any | null>(null)
  const [activeTab, setActiveTab] = useState<'recruiter' | 'operations'>('recruiter')
  const router = useRouter()

  const handleMarkPaidClick = (p: any) => {
    if (p.application?.status === 'SELECTED') {
      setValidationModal(p)
      return
    }

    // Proceed if not SELECTED
    processPayment(p.id)
  }

  const processPayment = async (id: string) => {
    setIsProcessing(id)
    try {
      await markRecruiterPaid(id)
    } catch (e) {
      alert("Failed to mark as paid")
    } finally {
      setIsProcessing(null)
    }
  }

  const handleOperationsMarkPaidClick = (op: any) => {
    if (op.placement?.application?.status === 'SELECTED') {
      setValidationModal({
        candidate: { firstName: op.candidateName, lastName: '' },
        company: { name: op.companyName }
      })
      return
    }
    processOperationsPayment(op.id)
  }

  const processOperationsPayment = async (id: string) => {
    setIsProcessing(id)
    try {
      await markOperationsSharePaid(id)
    } catch (e: any) {
      alert("Failed to mark as paid: " + e.message)
    } finally {
      setIsProcessing(null)
    }
  }

  return (
    <>
    <div className="flex gap-4 mb-4">
      <button
        onClick={() => setActiveTab('recruiter')}
        className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${activeTab === 'recruiter' ? 'bg-accent text-primary' : 'bg-primary border border-border text-light hover:border-accent hover:text-accent'}`}
      >
        Recruiter Payouts
      </button>
      <button
        onClick={() => setActiveTab('operations')}
        className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${activeTab === 'operations' ? 'bg-accent text-primary' : 'bg-primary border border-border text-light hover:border-accent hover:text-accent'}`}
      >
        Operations Share Payouts
      </button>
    </div>

    <div className="overflow-hidden rounded-2xl border border-border bg-primary-lighter shadow-lg">
      <div className="overflow-x-auto">
        {activeTab === 'recruiter' && (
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
                  {p.recruiter ? p.recruiter.name || p.recruiter.email : 'N/A'}
                </td>
                <td className="whitespace-nowrap px-6 py-4">
                  <div className="text-sm font-bold text-light">{p.candidate.firstName} {p.candidate.lastName}</div>
                  <div className="text-xs text-muted mt-1">{p.company.name}</div>
                </td>
                {isAdmin && (
                  <td className="whitespace-nowrap px-6 py-4 text-right text-sm text-accent font-bold">₹{p.placementValue.toLocaleString('en-IN')}</td>
                )}
                <td className={`whitespace-nowrap px-6 py-4 text-right text-sm font-bold ${showBrandTheme ? 'text-[#0D0D0D]' : 'text-yellow-400'}`}>₹{p.recruiterShare.toLocaleString('en-IN')}</td>
                <td className="whitespace-nowrap px-6 py-4 text-center">
                  <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase border ${
                    showBrandTheme
                      ? p.recruiterPaymentStatus === 'PAID'
                        ? 'bg-[#0D0D0D]/5 text-[#0D0D0D] border-[#0D0D0D]/20'
                        : 'bg-[#D91035]/10 text-[#D91035] border-[#D91035]/25'
                      : p.recruiterPaymentStatus === 'PAID'
                        ? 'bg-green-900/20 text-green-400 border-green-800/30'
                        : 'bg-orange-900/20 text-orange-400 border-orange-800/30'
                  }`}>
                    {p.recruiterPaymentStatus}
                  </span>
                </td>
                <td className="whitespace-nowrap px-6 py-4 text-center text-sm text-light">
                  {p.recruiterPaidDate ? new Date(p.recruiterPaidDate).toLocaleDateString() : '-'}
                </td>
                <td className="whitespace-nowrap px-6 py-4 text-right">
                  {isAdmin && p.recruiterPaymentStatus === 'PENDING' ? (
                    <button
                      onClick={() => handleMarkPaidClick(p)}
                      disabled={isProcessing === p.id}
                      className="px-3 py-1.5 bg-accent/10 border border-accent/20 text-accent text-xs font-bold rounded-lg hover:bg-accent hover:text-primary transition-colors disabled:opacity-50"
                    >
                      {isProcessing === p.id ? 'Processing...' : 'Mark as Paid'}
                    </button>
                  ) : p.recruiterPaymentStatus === 'PENDING' ? (
                    <span className="text-xs text-muted">Admin Only</span>
                  ) : (
                    <span className="text-xs text-muted">Paid</span>
                  )}
                </td>
              </tr>
            ))}
            {placements.length === 0 && (
              <tr>
                <td colSpan={isAdmin ? 7 : 6} className="px-6 py-12 text-sm text-muted text-center">No recruiter placements found.</td>
              </tr>
            )}
          </tbody>
        </table>
        )}

        {activeTab === 'operations' && (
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
            {operationsPayouts.map((op) => (
              <tr key={op.id} className="hover:bg-primary/50 transition-colors">
                <td className="whitespace-nowrap px-6 py-4 text-sm font-bold text-light">
                  {op.associatePartner?.name || op.associatePartner?.email || 'N/A'}
                </td>
                <td className="whitespace-nowrap px-6 py-4">
                  <div className="text-sm font-bold text-light">{op.candidateName}</div>
                  <div className="text-xs text-muted mt-1">{op.companyName}</div>
                </td>
                <td className={`whitespace-nowrap px-6 py-4 text-right text-sm font-bold ${showBrandTheme ? 'text-[#0D0D0D]' : 'text-yellow-400'}`}>₹{op.amount.toLocaleString('en-IN')}</td>
                <td className="whitespace-nowrap px-6 py-4 text-center">
                  <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase border ${
                    showBrandTheme
                      ? op.status === 'PAID'
                        ? 'bg-[#0D0D0D]/5 text-[#0D0D0D] border-[#0D0D0D]/20'
                        : 'bg-[#D91035]/10 text-[#D91035] border-[#D91035]/25'
                      : op.status === 'PAID'
                        ? 'bg-green-900/20 text-green-400 border-green-800/30'
                        : 'bg-orange-900/20 text-orange-400 border-orange-800/30'
                  }`}>
                    {op.status}
                  </span>
                </td>
                <td className="whitespace-nowrap px-6 py-4 text-center text-sm text-light">
                  {op.paidDate ? new Date(op.paidDate).toLocaleDateString() : '-'}
                </td>
                <td className="whitespace-nowrap px-6 py-4 text-right">
                  {isAdmin && op.status === 'PENDING' ? (
                    <button
                      onClick={() => handleOperationsMarkPaidClick(op)}
                      disabled={isProcessing === op.id}
                      className="px-3 py-1.5 bg-accent/10 border border-accent/20 text-accent text-xs font-bold rounded-lg hover:bg-accent hover:text-primary transition-colors disabled:opacity-50"
                    >
                      {isProcessing === op.id ? 'Processing...' : 'Mark as Paid'}
                    </button>
                  ) : op.status === 'PENDING' ? (
                    <span className="text-xs text-muted">Admin Only</span>
                  ) : (
                    <span className="text-xs text-muted">Paid</span>
                  )}
                </td>
              </tr>
            ))}
            {operationsPayouts.length === 0 && (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-sm text-muted text-center">No operations payouts found.</td>
              </tr>
            )}
          </tbody>
        </table>
        )}
      </div>
    </div>

    {/* Validation Modal */}
    {validationModal && (
      <div className="fixed inset-0 z-50 flex items-start justify-center pt-12 p-4 bg-black/50" style={{ backdropFilter: 'blur(4px)' }}>
        <div className={`${showBrandTheme ? 'bg-[#FFFFFF]' : 'bg-primary'} border border-border rounded-xl shadow-2xl w-full max-w-md flex flex-col`}>
          <div className="p-6 border-b border-border shrink-0">
            <h3 className="text-xl font-bold text-light">Candidate Join Confirmation Required</h3>
          </div>
          <div className="p-6">
            <p className="text-sm text-muted">
              Please confirm that <span className="font-bold text-light">"{validationModal.candidate.firstName} {validationModal.candidate.lastName}"</span> has joined <span className="font-bold text-light">"{validationModal.company.name}"</span> before releasing the recruiter payout.
            </p>
          </div>
          <div className={`p-6 border-t border-border ${showBrandTheme ? 'bg-[#F5F5F5]' : 'bg-primary-lighter'} flex justify-end gap-3 shrink-0 rounded-b-xl`}>
            <button
              type="button"
              onClick={() => setValidationModal(null)}
              className={`px-4 py-2 border border-border rounded-md text-sm font-medium text-light transition-colors ${showBrandTheme ? 'bg-[#FFFFFF] hover:bg-[#F5F5F5]' : 'bg-primary hover:bg-border'}`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => router.push('/applications')}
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
