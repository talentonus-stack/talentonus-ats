"use client"

import React, { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useRouter } from "next/navigation"
import { Check, ChevronDown, Loader2 } from "lucide-react"
import ApplicationStatusBadge, { getApplicationStatusColorClass } from "@/components/ApplicationStatusBadge"
import ApplicationStatusModals, {
  ApplicationTransitionPayload,
  AssociatePartnerOption,
  doesTransitionRequireModal,
  PendingStatusTransition,
} from "@/components/ApplicationStatusModals"
import { APPLICATION_STATUS_OPTIONS, formatApplicationStatusLabel } from "@/lib/applicationStatus"

interface EditableApplicationStatusBadgeProps {
  applicationId: string
  initialStatus: string
  candidateName: string
  canEdit: boolean
  isAdmin?: boolean
  associatePartners?: AssociatePartnerOption[]
  useBrandTheme?: boolean
}

type DropdownPosition = {
  left: number
  top?: number
  bottom?: number
  maxHeight: number
}

export default function EditableApplicationStatusBadge({
  applicationId,
  initialStatus,
  candidateName,
  canEdit,
  isAdmin = false,
  associatePartners = [],
  useBrandTheme = true,
}: EditableApplicationStatusBadgeProps) {
  const router = useRouter()
  const [status, setStatus] = useState(initialStatus)
  const [isOpen, setIsOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [pendingTransition, setPendingTransition] = useState<PendingStatusTransition | null>(null)
  const [feedback, setFeedback] = useState<{ text: string; type: "success" | "error" } | null>(null)
  const [dropdownPos, setDropdownPos] = useState<DropdownPosition | null>(null)

  const buttonRef = useRef<HTMLButtonElement | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current)
      }
    }
  }, [])

  const showFeedback = (text: string, type: "success" | "error") => {
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current)
    }
    setFeedback({ text, type })
    feedbackTimerRef.current = setTimeout(() => {
      setFeedback(null)
    }, 3500)
  }

  const updateMenuPosition = () => {
    if (!buttonRef.current) return
    const rect = buttonRef.current.getBoundingClientRect()
    const viewportHeight = window.innerHeight
    const viewportWidth = window.innerWidth
    const spaceBelow = viewportHeight - rect.bottom - 12
    const spaceAbove = rect.top - 12
    const openUpward = spaceBelow < 260 && spaceAbove > spaceBelow
    const menuWidth = 224
    const left = Math.min(Math.max(8, rect.left), Math.max(8, viewportWidth - menuWidth - 8))

    if (openUpward) {
      setDropdownPos({
        left,
        bottom: viewportHeight - rect.top + 6,
        maxHeight: Math.min(340, Math.max(160, spaceAbove)),
      })
    } else {
      setDropdownPos({
        left,
        top: rect.bottom + 6,
        maxHeight: Math.min(340, Math.max(160, spaceBelow)),
      })
    }
  }

  useEffect(() => {
    if (!isOpen) return

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (buttonRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return
      }
      setIsOpen(false)
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false)
      }
    }

    const handleScrollOrResize = (event: Event) => {
      if (menuRef.current && event.target instanceof Node && menuRef.current.contains(event.target)) {
        return
      }
      setIsOpen(false)
    }

    document.addEventListener("mousedown", handleMouseDown)
    document.addEventListener("keydown", handleKeyDown)
    window.addEventListener("scroll", handleScrollOrResize, true)
    window.addEventListener("resize", handleScrollOrResize)

    return () => {
      document.removeEventListener("mousedown", handleMouseDown)
      document.removeEventListener("keydown", handleKeyDown)
      window.removeEventListener("scroll", handleScrollOrResize, true)
      window.removeEventListener("resize", handleScrollOrResize)
    }
  }, [isOpen])

  if (!canEdit) {
    return <ApplicationStatusBadge status={status} />
  }

  const persistStatusChange = async (
    targetApplicationId: string,
    newStatus: string,
    payload?: ApplicationTransitionPayload
  ) => {
    setIsSaving(true)
    try {
      const res = await fetch(`/api/applications/${targetApplicationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus, ...payload }),
      })

      const data = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(data?.error || "Failed to update application status")
      }

      const persistedStatus = data?.status || newStatus
      setStatus(persistedStatus)
      setPendingTransition(null)
      showFeedback(`Status updated to ${formatApplicationStatusLabel(persistedStatus)}`, "success")
      router.refresh()
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Failed to update application status"
      setPendingTransition(null)
      showFeedback(message, "error")
    } finally {
      setIsSaving(false)
    }
  }

  const handleToggle = () => {
    if (isSaving) return
    if (!isOpen) {
      updateMenuPosition()
      setIsOpen(true)
    } else {
      setIsOpen(false)
    }
  }

  const handleOptionSelect = (newStatus: string) => {
    setIsOpen(false)
    if (newStatus === status || isSaving) return

    if (doesTransitionRequireModal(status, newStatus)) {
      setPendingTransition({
        appId: applicationId,
        currentStatus: status,
        newStatus,
        candidateName,
      })
      return
    }

    void persistStatusChange(applicationId, newStatus)
  }

  const colorClass = getApplicationStatusColorClass(status)
  const displayText = formatApplicationStatusLabel(status)

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        disabled={isSaving}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={`Change application status (${displayText})`}
        title={isSaving ? "Saving status..." : `${displayText} — click to change status`}
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wider uppercase transition-opacity focus:outline-none focus:ring-2 focus:ring-[#D91035]/40 ${
          isSaving ? "cursor-wait opacity-75" : "cursor-pointer hover:opacity-85"
        } ${colorClass}`}
      >
        <span className="truncate">{isSaving ? "Saving..." : displayText}</span>
        {isSaving ? (
          <Loader2 className="h-2.5 w-2.5 shrink-0 animate-spin" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-2.5 w-2.5 shrink-0 opacity-75" aria-hidden="true" />
        )}
      </button>

      {isOpen &&
        dropdownPos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label="Select application status"
            style={{
              position: "fixed",
              left: `${dropdownPos.left}px`,
              top: dropdownPos.top !== undefined ? `${dropdownPos.top}px` : undefined,
              bottom: dropdownPos.bottom !== undefined ? `${dropdownPos.bottom}px` : undefined,
              maxHeight: `${dropdownPos.maxHeight}px`,
            }}
            className="z-50 w-56 overflow-y-auto custom-scrollbar rounded-xl border border-[#0D0D0D]/15 bg-[#FFFFFF] p-1.5 shadow-xl"
          >
            {APPLICATION_STATUS_OPTIONS.map((option) => {
              const isSelected = option.value === status
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleOptionSelect(option.value)}
                  className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left transition-colors ${
                    isSelected ? "bg-[#F5F5F5]" : "hover:bg-[#F5F5F5]"
                  }`}
                >
                  <ApplicationStatusBadge status={option.value} label={option.label} />
                  {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-[#0D0D0D]" />}
                </button>
              )
            })}
          </div>,
          document.body
        )}

      {pendingTransition &&
        typeof document !== "undefined" &&
        createPortal(
          <ApplicationStatusModals
            key={`${pendingTransition.appId}-${pendingTransition.newStatus}`}
            pendingTransition={pendingTransition}
            showBrandTheme={useBrandTheme}
            isAdmin={isAdmin}
            associatePartners={associatePartners}
            isSubmitting={isSaving}
            onConfirm={persistStatusChange}
            onCancel={() => {
              if (!isSaving) setPendingTransition(null)
            }}
          />,
          document.body
        )}

      {feedback &&
        typeof document !== "undefined" &&
        createPortal(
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
          </div>,
          document.body
        )}
    </>
  )
}
