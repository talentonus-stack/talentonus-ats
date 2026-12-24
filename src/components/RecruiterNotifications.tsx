"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Bell, X, AlertCircle, CheckCircle, Info, ExternalLink } from "lucide-react"
import Link from "next/link"

const NOTIFICATION_POLL_INTERVAL_MS = 45000

type NotificationType = "NEUTRAL" | "SUCCESS" | "ERROR"

interface Notification {
  id: string
  message: string
  type: NotificationType
  isDismissed: boolean
  createdAt: string
  actionUrl?: string | null
}

export default function RecruiterNotifications({ isAdmin = false, isRecruiter = false, isAssociatePartner = false }: { isAdmin?: boolean; isRecruiter?: boolean; isAssociatePartner?: boolean }) {
  const useBrandTheme = isAdmin || isRecruiter || isAssociatePartner
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const inFlightRef = useRef(false)
  const abortControllerRef = useRef<AbortController | null>(null)
  const isMountedRef = useRef(true)

  const fetchNotifications = useCallback(async () => {
    if (typeof document !== "undefined" && document.visibilityState !== "visible") {
      return
    }
    if (inFlightRef.current) {
      return
    }

    inFlightRef.current = true
    const controller = new AbortController()
    abortControllerRef.current = controller

    try {
      const res = await fetch("/api/notifications", { signal: controller.signal })
      if (res.ok && isMountedRef.current) {
        const data = await res.json()
        if (isMountedRef.current) {
          setNotifications(data)
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return
      }
      console.error("Failed to fetch notifications:", error)
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null
      }
      inFlightRef.current = false
    }
  }, [])

  // Visibility-aware polling (45s while tab is visible, paused while hidden)
  useEffect(() => {
    isMountedRef.current = true
    let intervalId: ReturnType<typeof setInterval> | null = null

    const stopPolling = () => {
      if (intervalId !== null) {
        clearInterval(intervalId)
        intervalId = null
      }
    }

    const startPolling = () => {
      if (intervalId === null) {
        intervalId = setInterval(() => {
          void fetchNotifications()
        }, NOTIFICATION_POLL_INTERVAL_MS)
      }
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void fetchNotifications()
        startPolling()
      } else {
        stopPolling()
      }
    }

    if (document.visibilityState === "visible") {
      // Schedule on microtask so initial async fetch does not trigger set-state-in-effect lint rule
      Promise.resolve().then(() => {
        if (isMountedRef.current) {
          void fetchNotifications()
        }
      })
      startPolling()
    }

    document.addEventListener("visibilitychange", handleVisibilityChange)

    return () => {
      isMountedRef.current = false
      stopPolling()
      document.removeEventListener("visibilitychange", handleVisibilityChange)
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
        abortControllerRef.current = null
      }
      inFlightRef.current = false
    }
  }, [fetchNotifications])

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const dismissNotification = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation() // Prevent dropdown from closing or other clicks
    try {
      // Optimistic update
      setNotifications(prev => prev.filter(n => n.id !== id))

      const res = await fetch(`/api/notifications/${id}/dismiss`, {
        method: "PATCH",
      })

      if (!res.ok) {
        // Revert on failure (simple reload for now)
        fetchNotifications()
      }
    } catch (error) {
      console.error("Failed to dismiss notification:", error)
      fetchNotifications()
    }
  }

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Icon Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`relative p-2 rounded-full border transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 group ${
          useBrandTheme
            ? "bg-[#FFFFFF] border-[#0D0D0D]/15 hover:border-[#D91035] focus:ring-[#D91035] focus:ring-offset-[#F5F5F5] shadow-sm"
            : "bg-primary border-border hover:border-accent focus:ring-accent focus:ring-offset-primary"
        }`}
      >
        <Bell className={`w-5 h-5 transition-colors ${useBrandTheme ? "text-[#676767] group-hover:text-[#0D0D0D]" : "text-muted group-hover:text-light"}`} />
        {notifications.length > 0 && (
          <span className={`absolute top-0 right-0 inline-flex items-center justify-center w-4 h-4 text-[10px] font-bold rounded-full -translate-y-1/4 translate-x-1/4 ${
            useBrandTheme ? "text-[#F5F5F5] bg-[#D91035]" : "text-primary bg-accent"
          }`}>
            {notifications.length}
          </span>
        )}
      </button>

      {/* Dropdown Panel */}
      {isOpen && (
        <div className={`absolute right-0 mt-2 w-80 sm:w-96 rounded-xl shadow-2xl z-50 overflow-hidden flex flex-col max-h-[80vh] border ${
          useBrandTheme ? "bg-[#FFFFFF] border-[#0D0D0D]/15" : "bg-primary-lighter border-border"
        }`}>
          <div className={`p-4 border-b flex items-center justify-between ${
            useBrandTheme ? "border-[#0D0D0D]/10 bg-[#F5F5F5]" : "border-border bg-primary/50"
          }`}>
            <h3 className={`font-semibold flex items-center gap-2 ${useBrandTheme ? "text-[#0D0D0D]" : "text-light"}`}>
              Notifications
              <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                useBrandTheme ? "bg-[#D91035]/10 text-[#D91035]" : "bg-accent/20 text-accent"
              }`}>
                {notifications.length} New
              </span>
            </h3>
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-2 custom-scrollbar">
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-muted">
                <Bell className="w-8 h-8 mx-auto mb-3 opacity-20" />
                <p className="text-sm">You're all caught up!</p>
              </div>
            ) : (
              notifications.map((notif) => {
                const isError = notif.type === "ERROR"
                const isSuccess = notif.type === "SUCCESS"

                const cardClass = useBrandTheme
                  ? isError
                    ? 'bg-[#FFFFFF] border-[#D91035]/35 hover:border-[#D91035]'
                    : isSuccess
                      ? 'bg-[#F5F5F5] border-[#0D0D0D]/15 hover:border-[#D91035]/50'
                      : 'bg-[#FFFFFF] border-[#0D0D0D]/10 hover:border-[#0D0D0D]/25'
                  : isError
                    ? 'bg-red-900/10 border-red-900/30 hover:border-red-500/50'
                    : isSuccess
                      ? 'bg-accent/5 border-accent/20 hover:border-accent/50'
                      : 'bg-primary border-border hover:border-accent/50'

                const renderNotifIcon = () => {
                  if (useBrandTheme) {
                    if (isError) return <AlertCircle className="w-4 h-4 text-[#D91035]" />
                    if (isSuccess) return <CheckCircle className="w-4 h-4 text-[#D91035]" />
                    return <Info className="w-4 h-4 text-[#676767]" />
                  }
                  if (isError) return <AlertCircle className="w-4 h-4 text-red-500" />
                  if (isSuccess) return <CheckCircle className="w-4 h-4 text-accent" />
                  return <Info className="w-4 h-4 text-blue-400" />
                }

                return (
                  <div
                    key={notif.id}
                    className={`relative rounded-lg border group animate-fade-in ${cardClass} transition-colors`}
                  >
                    <div className="relative p-4 pr-10">
                      {notif.actionUrl ? (
                        <Link
                          href={notif.actionUrl}
                          className="block"
                          onClick={() => setIsOpen(false)}
                        >
                          <div className="flex items-start gap-3">
                            <div className="shrink-0 mt-0.5">
                              {renderNotifIcon()}
                            </div>
                            <div className="flex-1 pr-2">
                              <p className={`text-sm transition-colors ${
                                useBrandTheme
                                  ? "text-[#0D0D0D] group-hover:text-[#D91035]"
                                  : `${isError ? 'text-red-100' : 'text-light'} group-hover:text-accent`
                              }`}>
                                {notif.message}
                              </p>
                              <div className="flex items-center gap-2 mt-1">
                                <p className={`text-xs opacity-70 ${useBrandTheme ? "text-[#676767]" : "text-muted"}`}>
                                  {new Date(notif.createdAt).toLocaleString()}
                                </p>
                                <span className={`flex items-center gap-1 text-[10px] opacity-0 group-hover:opacity-100 transition-opacity ${
                                  useBrandTheme ? "text-[#D91035]" : "text-accent"
                                }`}>
                                  <ExternalLink className="w-3 h-3" /> View
                                </span>
                              </div>
                            </div>
                          </div>
                        </Link>
                      ) : (
                        <div className="flex items-start gap-3">
                          <div className="shrink-0 mt-0.5">
                            {renderNotifIcon()}
                          </div>
                          <div>
                            <p className={`text-sm ${
                              useBrandTheme ? "text-[#0D0D0D]" : (isError ? 'text-red-100' : 'text-light')
                            }`}>
                              {notif.message}
                            </p>
                            <p className={`text-xs mt-1 opacity-70 ${useBrandTheme ? "text-[#676767]" : "text-muted"}`}>
                              {new Date(notif.createdAt).toLocaleString()}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Dismiss Button */}
                      <button
                        onClick={(e) => dismissNotification(e, notif.id)}
                        className="absolute top-3 right-3 p-1 rounded-md text-muted hover:text-light hover:bg-primary/50 transition-colors focus:outline-none z-10"
                        title="Dismiss"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
