"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { deleteCompany } from "./actions"
import { Eye, Edit2, Trash2, X, AlertTriangle, CheckCircle2 } from "lucide-react"

type CompanyStat = {
  id: string
  name: string
  website: string | null
  status: string
  industry: string | null
  _count: { jobs: number }
  totalCandidates: number
  hiredCandidates: number
}

export default function CompanyListClient({ companies, isAdmin, useBrandTheme = false }: { companies: CompanyStat[], isAdmin: boolean, useBrandTheme?: boolean }) {
  const showBrandTheme = isAdmin || useBrandTheme
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [companyToDelete, setCompanyToDelete] = useState<CompanyStat | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [successToast, setSuccessToast] = useState<string | null>(null)
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current)
      }
    }
  }, [])

  const showSuccessToast = (message: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current)
    }
    setSuccessToast(message)
    toastTimerRef.current = setTimeout(() => {
      setSuccessToast(null)
    }, 3000)
  }

  const confirmDelete = (company: CompanyStat) => {
    setCompanyToDelete(company)
    setDeleteError(null)
    setDeleteModalOpen(true)
  }

  const handleDelete = async () => {
    if (!companyToDelete) return
    setIsDeleting(true)
    setDeleteError(null)
    try {
      const res = await deleteCompany(companyToDelete.id)
      setDeleteModalOpen(false)
      setCompanyToDelete(null)
      showSuccessToast(res.message)
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to delete company"
      setDeleteError(message)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <>
      {successToast && (
        <div
          role="status"
          className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-5 py-3 rounded-xl shadow-lg border text-sm font-semibold animate-fade-in ${
            showBrandTheme
              ? "bg-[#FFFFFF] text-[#0D0D0D] border-[#0D0D0D]/15 border-l-4 border-l-[#D91035]"
              : "bg-primary-lighter text-light border-border"
          }`}
        >
          <CheckCircle2 className={`w-4 h-4 shrink-0 ${showBrandTheme ? "text-[#D91035]" : "text-accent"}`} />
          <span>{successToast}</span>
        </div>
      )}
      <div className="overflow-hidden rounded-2xl border border-border bg-primary-lighter shadow-lg">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border">
            <thead className="bg-primary-lighter/50">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Company Details</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Industry</th>
                <th className="px-6 py-4 text-center text-xs font-semibold text-muted uppercase tracking-wider">Active Jobs</th>
                <th className="px-6 py-4 text-center text-xs font-semibold text-muted uppercase tracking-wider">Total Candidates</th>
                <th className="px-6 py-4 text-center text-xs font-semibold text-muted uppercase tracking-wider">Hired</th>
                <th className="px-6 py-4 text-right text-xs font-semibold text-muted uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {companies.map((company) => (
                <tr key={company.id} className="hover:bg-primary/50 transition-colors group">
                  <td className="whitespace-nowrap px-6 py-4">
                    <Link href={`/companies/${company.id}`} prefetch={false} className="block">
                      <div className="text-sm font-bold text-light group-hover:text-accent transition-colors">{company.name}</div>
                      <div className="text-xs text-muted mt-1">{company.website || 'No website'}</div>
                      <span className={`mt-2 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase border ${
                        showBrandTheme
                          ? company.status === 'ACTIVE'
                            ? 'bg-[#0A8000]/10 text-[#0A8000] border-[#0A8000]/50'
                            : 'bg-[#D91035]/10 text-[#D91035] border-[#D91035]/25'
                          : company.status === 'ACTIVE'
                            ? 'bg-accent/10 text-accent border-accent/20'
                            : 'bg-red-900/20 text-red-400 border-red-800/30'
                      }`}>
                        {company.status}
                      </span>
                    </Link>
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm text-light font-medium">{company.industry || 'N/A'}</td>
                  <td className="whitespace-nowrap px-6 py-4 text-center text-sm text-light font-medium">{company._count.jobs}</td>
                  <td className="whitespace-nowrap px-6 py-4 text-center text-sm text-light font-medium">{company.totalCandidates}</td>
                  <td className="whitespace-nowrap px-6 py-4 text-center text-sm text-accent font-bold">{company.hiredCandidates}</td>
                  <td className="whitespace-nowrap px-6 py-4 text-right text-sm font-medium">
                    <div className="flex items-center justify-end gap-3">
                      <Link href={`/companies/${company.id}`} prefetch={false} className="text-muted hover:text-accent transition-colors p-1" title="View Dashboard">
                        <Eye className="w-4 h-4" />
                      </Link>
                      {isAdmin && (
                        <>
                          <Link href={`/companies/${company.id}/edit`} prefetch={false} className="text-muted hover:text-light transition-colors p-1" title="Edit Company">
                            <Edit2 className="w-4 h-4" />
                          </Link>
                          <button
                            onClick={() => confirmDelete(company)}
                            className="text-muted hover:text-[#D91035] transition-colors p-1"
                            title="Delete Company"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {companies.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-sm text-muted text-center">No companies found. Add your first client company.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {deleteModalOpen && companyToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-primary-lighter border border-border rounded-2xl w-full max-w-md shadow-2xl relative p-6">
            <button
              onClick={() => setDeleteModalOpen(false)}
              className="absolute top-4 right-4 text-muted hover:text-light transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-4 mb-4 text-[#D91035]">
              <AlertTriangle className="w-8 h-8" />
              <h2 className="text-xl font-bold text-light">Delete Company</h2>
            </div>

            <p className="text-sm text-muted mb-6">
              Are you sure you want to delete <span className="font-bold text-light">{companyToDelete.name}</span>?
              {companyToDelete._count.jobs > 0 && (
                <span className="block mt-2 text-[#D91035] font-medium">
                  This company has {companyToDelete._count.jobs} associated jobs and cannot be permanently deleted. It will be marked as INACTIVE instead.
                </span>
              )}
            </p>

            {deleteError && (
              <div className="mb-4 p-3 rounded-lg text-sm font-bold bg-[#D91035]/10 border border-[#D91035]/30 text-center text-[#D91035]">
                {deleteError}
              </div>
            )}

            <div className="flex justify-end gap-3">
              <button
                onClick={() => setDeleteModalOpen(false)}
                className="px-4 py-2 rounded-lg text-sm font-bold text-muted hover:text-light transition-colors"
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={isDeleting}
                className="px-4 py-2 rounded-lg text-sm font-bold bg-[#D91035] text-[#FFFFFF] hover:bg-[#D91035]/90 transition-colors disabled:opacity-50"
              >
                {isDeleting ? "Processing..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
