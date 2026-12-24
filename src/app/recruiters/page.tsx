import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { SAFE_USER_SUMMARY_SELECT } from "@/lib/userSelects"
import Link from "next/link"
import { Eye, Pencil, UserPlus } from "lucide-react"
import { authOptions } from "@/lib/auth"
import DisableButton from "./DisableButton"
import PageHeader from "@/components/PageHeader"

export const dynamic = "force-dynamic"


export default async function RecruitersPage() {
  const session = await getServerSession(authOptions)
  if (!session || !["ADMIN", "ASSOCIATE_PARTNER"].includes((session.user as any).role)) {
    redirect("/login")
  }
  const isAdmin = (session.user as any).role === "ADMIN"
  const useBrandTheme = isAdmin || (session.user as { role?: string }).role === "ASSOCIATE_PARTNER"

  let recruiters: any[] = []
  try {
    recruiters = await prisma.user.findMany({
      where: {
        role: { in: ["RECRUITER", "ASSOCIATE_PARTNER"] }
      },
      select: {
        ...SAFE_USER_SUMMARY_SELECT,
        mobile: true,
        location: true,
        status: true,
      },
      orderBy: { createdAt: "desc" }
    })
  } catch (e) {
    console.error("Failed to load recruiters", e)
  }

  return (
    <div className="animate-fade-in max-w-7xl mx-auto">
      <PageHeader
        title="Recruiters"
        description="Manage recruiter accounts."
        icon={UserPlus}
        action={
          <Link
            href="/recruiters/new"
            className={`inline-flex items-center rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-primary hover:bg-accent-hover transition-colors ${useBrandTheme ? '' : 'shadow-[0_0_15px_rgba(170,255,0,0.2)] hover:shadow-[0_0_20px_rgba(170,255,0,0.4)]'}`}
          >
            Add Recruiter
          </Link>
        }
      />
      <div className="overflow-hidden rounded-2xl border border-border bg-primary-lighter shadow-lg">
        <table className="min-w-full divide-y divide-border">
          <thead className="bg-primary-lighter/50">
            <tr>
              <th className="px-6 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Name</th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Email</th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Mobile</th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Location</th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Status</th>
              <th className="px-6 py-4 text-right text-xs font-semibold text-muted uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-primary-lighter">
            {recruiters.map((r) => (
              <tr key={r.id} className="hover:bg-primary/50 transition-colors group">
                <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-light group-hover:text-accent transition-colors">{r.name}</td>
                <td className="whitespace-nowrap px-6 py-4 text-sm text-muted">{r.email}</td>
                <td className="whitespace-nowrap px-6 py-4 text-sm text-muted">{r.mobile || 'N/A'}</td>
                <td className="whitespace-nowrap px-6 py-4 text-sm text-muted">{r.location || 'N/A'}</td>
                <td className="whitespace-nowrap px-6 py-4 text-sm">
                  <span className={`inline-flex rounded-full px-2 text-xs font-semibold leading-5 ${
                    useBrandTheme
                      ? r.status === 'ACTIVE'
                        ? 'bg-[#0D0D0D]/5 text-[#0D0D0D] border border-[#0D0D0D]/20'
                        : 'bg-[#D91035]/10 text-[#D91035] border border-[#D91035]/25'
                      : r.status === 'ACTIVE'
                        ? 'bg-accent/10 text-accent border-accent/20'
                        : 'bg-red-900/20 text-red-400 border-red-800/30'
                  }`}>
                    {r.status}
                  </span>
                </td>
                <td className="whitespace-nowrap px-6 py-4 text-right text-sm font-medium flex items-center justify-end gap-3 text-muted">
                  <Link href={`/recruiters/${r.id}`} prefetch={false} className="hover:text-accent transition-colors" title="View Recruiter">
                    <Eye className="w-4 h-4" />
                  </Link>
                  <Link href={`/recruiters/${r.id}/edit`} prefetch={false} className="hover:text-accent transition-colors" title="Edit Recruiter">
                    <Pencil className="w-4 h-4" />
                  </Link>
                  <DisableButton id={r.id} status={r.status} isAdmin={isAdmin} useBrandTheme={useBrandTheme} />
                </td>
              </tr>
            ))}
            {recruiters.length === 0 && (
              <tr>
                <td colSpan={6} className="whitespace-nowrap px-6 py-12 text-sm text-muted text-center">No recruiters found.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
