"use client"

import { disableRecruiter } from "./actions"
import { Ban } from "lucide-react"

export default function DisableButton({ id, status, isAdmin, useBrandTheme = false }: { id: string, status: string, isAdmin?: boolean, useBrandTheme?: boolean }) {
  const showBrandTheme = isAdmin || useBrandTheme
  const isInactive = status === "INACTIVE"

  const handleDisable = async () => {
    if (confirm("Are you sure you want to disable this recruiter? They will no longer be able to log in.")) {
      await disableRecruiter(id)
    }
  }

  if (isInactive) {
    return (
      <span className={showBrandTheme ? "text-[#D91035]/40" : "text-red-900/50"} title="Disabled">
        <Ban className="w-4 h-4" />
      </span>
    )
  }

  return (
    <button
      onClick={handleDisable}
      className={`text-muted transition-colors ${showBrandTheme ? 'hover:text-[#D91035]' : 'hover:text-red-400'}`}
      title="Disable Recruiter"
    >
      <Ban className="w-4 h-4" />
    </button>
  )
}
