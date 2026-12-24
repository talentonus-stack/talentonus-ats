"use client"

import Link from "next/link"
import { Eye, Pencil, Trash2 } from "lucide-react"
import { deleteCandidate } from "./actions"

export default function CandidateActions({ candidate, isAdmin }: { candidate: any, isAdmin: boolean }) {
  const handleDelete = async () => {
    if (confirm("Are you sure you want to permanently delete this candidate and all their applications?")) {
      await deleteCandidate(candidate.id)
    }
  }

  return (
    <div className="flex items-center justify-end gap-3 text-muted">
      <Link
        href={`/candidates/${candidate.id}`}
        prefetch={false}
        className="hover:text-accent transition-colors"
        title="View Candidate"
      >
        <Eye className="w-4 h-4" />
      </Link>
      {isAdmin && (
        <>
          <Link
            href={`/candidates/${candidate.id}/edit`}
            prefetch={false}
            className="hover:text-accent transition-colors"
            title="Edit Candidate"
          >
            <Pencil className="w-4 h-4" />
          </Link>
          <button
            onClick={handleDelete}
            className="hover:text-[#D91035] transition-colors"
            title="Delete Candidate"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </>
      )}
    </div>
  )
}
