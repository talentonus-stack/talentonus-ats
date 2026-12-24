"use client"

import { useState, Suspense, useEffect, useCallback, useTransition, useOptimistic } from "react"
import { useRouter, usePathname, useSearchParams } from "next/navigation"

type JobOption = {
  id: string
  title: string
}

type RecruiterOption = {
  id: string
  name: string | null
}

function FiltersInner({ jobs, recruiters }: { jobs: JobOption[], recruiters: RecruiterOption[] }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  const urlName = searchParams.get("name") || ""
  const urlJobId = searchParams.get("jobId") || ""
  const urlStage = searchParams.get("stage") || ""
  const urlRecruiterId = searchParams.get("recruiterId") || ""

  const [nameDraft, setNameDraft] = useState<{ base: string; value: string } | null>(null)
  const name = nameDraft && nameDraft.base === urlName ? nameDraft.value : urlName

  const [optimisticJobId, setOptimisticJobId] = useOptimistic(urlJobId)
  const [optimisticStage, setOptimisticStage] = useOptimistic(urlStage)
  const [optimisticRecruiterId, setOptimisticRecruiterId] = useOptimistic(urlRecruiterId)

  // Helper to push to router within a non-blocking React transition
  const updateUrl = useCallback((newName: string, newJobId: string, newStage: string, newRecruiterId: string) => {
    const params = new URLSearchParams(searchParams.toString())

    // Always reset to page 1 when filters change
    params.delete("page")

    if (newName.trim()) params.set("name", newName.trim())
    else params.delete("name")

    if (newJobId) params.set("jobId", newJobId)
    else params.delete("jobId")

    if (newStage) params.set("stage", newStage)
    else params.delete("stage")

    if (newRecruiterId) params.set("recruiterId", newRecruiterId)
    else params.delete("recruiterId")

    const query = params.toString()
    const targetUrl = query ? `${pathname}?${query}` : pathname

    startTransition(() => {
      if (newJobId !== urlJobId) setOptimisticJobId(newJobId)
      if (newStage !== urlStage) setOptimisticStage(newStage)
      if (newRecruiterId !== urlRecruiterId) setOptimisticRecruiterId(newRecruiterId)
      router.push(targetUrl)
    })
  }, [searchParams, pathname, router, urlJobId, urlStage, urlRecruiterId, setOptimisticJobId, setOptimisticStage, setOptimisticRecruiterId]);

  // Debounce effect for candidate name
  useEffect(() => {
    if (name.trim() !== urlName.trim()) {
      const timer = setTimeout(() => {
        updateUrl(name, urlJobId, urlStage, urlRecruiterId);
      }, 400); // 400ms debounce
      return () => clearTimeout(timer);
    }
  }, [name, urlName, urlJobId, urlStage, urlRecruiterId, updateUrl]);

  return (
    <div className="bg-primary-lighter rounded-2xl border border-border p-6 mb-6 shadow-sm relative">
      {isPending && (
        <div
          aria-live="polite"
          className="absolute top-2.5 right-4 inline-flex items-center gap-1.5 text-[11px] font-medium text-muted"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#D91035] animate-pulse" />
          <span>Updating...</span>
        </div>
      )}
      <div className={`flex flex-col md:flex-row gap-6 transition-opacity duration-150 ${isPending ? "opacity-80" : "opacity-100"}`}>
        <div className="flex-1">
          <label htmlFor="filter-name" className="block text-xs font-semibold text-muted mb-2 uppercase tracking-wider">Candidate Name</label>
          <input
            id="filter-name"
            type="text"
            placeholder="Search by name..."
            value={name}
            onChange={(e) => setNameDraft({ base: urlName, value: e.target.value })}
            className="block w-full rounded-lg border-0 py-2.5 px-3.5 text-light bg-primary shadow-sm ring-1 ring-inset ring-border placeholder:text-muted focus:ring-2 focus:ring-inset focus:ring-accent sm:text-sm sm:leading-6"
          />
        </div>

        <div className="flex-1">
          <label htmlFor="filter-job" className="block text-xs font-semibold text-muted mb-2 uppercase tracking-wider">Applied Job</label>
          <select
            id="filter-job"
            value={optimisticJobId}
            onChange={(e) => {
              const newVal = e.target.value;
              updateUrl(name, newVal, urlStage, urlRecruiterId);
            }}
            className="block w-full rounded-lg border-0 py-2.5 px-3.5 text-light bg-primary shadow-sm ring-1 ring-inset ring-border focus:ring-2 focus:ring-inset focus:ring-accent sm:text-sm sm:leading-6 [&>option]:bg-primary"
          >
            <option value="">All Jobs</option>
            {jobs.map(j => (
              <option key={j.id} value={j.id}>{j.title}</option>
            ))}
          </select>
        </div>

        <div className="flex-1">
          <label htmlFor="filter-stage" className="block text-xs font-semibold text-muted mb-2 uppercase tracking-wider">Application Stage</label>
          <select
            id="filter-stage"
            value={optimisticStage}
            onChange={(e) => {
              const newVal = e.target.value;
              updateUrl(name, urlJobId, newVal, urlRecruiterId);
            }}
            className="block w-full rounded-lg border-0 py-2.5 px-3.5 text-light bg-primary shadow-sm ring-1 ring-inset ring-border focus:ring-2 focus:ring-inset focus:ring-accent sm:text-sm sm:leading-6 [&>option]:bg-primary"
          >
            <option value="">All Stages</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="SCREENING">Screening</option>
            <option value="SHORTLISTED">Shortlisted</option>
            <option value="SUBMITTED_TO_CLIENT">Submitted to Client</option>
            <option value="L1_SCHEDULED">L1 Scheduled</option>
            <option value="L1_CLEARED">L1 Cleared</option>
            <option value="L2_SCHEDULED">L2 Scheduled</option>
            <option value="L2_CLEARED">L2 Cleared</option>
            <option value="FINAL_ROUND_SCHEDULED">Final Round Scheduled</option>
            <option value="SELECTED">Selected</option>
            <option value="REJECTED">Rejected</option>
            <option value="JOINED">Joined</option>
            <option value="BACKED_OUT">Backed Out</option>
          </select>
        </div>

        <div className="flex-1">
          <label htmlFor="filter-recruiter" className="block text-xs font-semibold text-muted mb-2 uppercase tracking-wider">Recruiter Name</label>
          <select
            id="filter-recruiter"
            value={optimisticRecruiterId}
            onChange={(e) => {
              const newVal = e.target.value;
              updateUrl(name, urlJobId, urlStage, newVal);
            }}
            className="block w-full rounded-lg border-0 py-2.5 px-3.5 text-light bg-primary shadow-sm ring-1 ring-inset ring-border focus:ring-2 focus:ring-inset focus:ring-accent sm:text-sm sm:leading-6 [&>option]:bg-primary"
          >
            <option value="">All Recruiters</option>
            {recruiters.map(r => (
              <option key={r.id} value={r.id}>{r.name || 'Unknown'}</option>
            ))}
          </select>
        </div>
      </div>
    </div>
  )
}

export default function CandidateFilters(props: { jobs: JobOption[], recruiters: RecruiterOption[] }) {
  return (
    <Suspense fallback={<div className="h-[104px] bg-primary-lighter rounded-2xl border border-border p-6 mb-6 shadow-sm animate-pulse"></div>}>
      <FiltersInner {...props} />
    </Suspense>
  )
}
