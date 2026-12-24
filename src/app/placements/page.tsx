import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { SAFE_USER_SUMMARY_SELECT } from "@/lib/userSelects"
import { authOptions } from "@/lib/auth"
import { IndianRupee, FileText } from "lucide-react"
import PageHeader from "@/components/PageHeader"
import { calculateTalentonusRetainedShare } from "@/lib/payoutCalculations"

export const dynamic = "force-dynamic"

export default async function PlacementsPage() {
  const session = await getServerSession(authOptions)
  if (!session || !["ADMIN", "ASSOCIATE_PARTNER"].includes((session.user as any).role)) {
    redirect("/login")
  }

  const isAdmin = (session.user as any).role === "ADMIN"
  const useBrandTheme = isAdmin || (session.user as { role?: string }).role === "ASSOCIATE_PARTNER"

  let placements = await prisma.placement.findMany({
    select: {
      id: true,
      offeredCTC: true,
      expectedJoiningDate: true,
      placementValue: true,
      talentonusShare: true,
      recruiterShare: true,
      recruiterPaymentStatus: true,
      status: true,
      candidate: {
        select: {
          firstName: true,
          lastName: true,
        },
      },
      company: {
        select: {
          name: true,
        },
      },
      job: {
        select: {
          title: true,
        },
      },
      recruiter: { select: SAFE_USER_SUMMARY_SELECT },
      ...(isAdmin
        ? {
            operationsPayout: {
              select: {
                amount: true,
                status: true,
                associatePartner: { select: SAFE_USER_SUMMARY_SELECT },
              },
            },
          }
        : {}),
    },
    orderBy: { createdAt: "desc" }
  })

  // Security: Strip internal Talentonus margins if the user is an Associate Partner
  if (!isAdmin) {
    placements = placements.map(p => ({
      ...p,
      talentonusShare: 0
    }))
  }

  return (
    <div className="animate-fade-in max-w-7xl mx-auto">
      <PageHeader
        title="Placements & Revenue"
        description="Track candidate placements, revenue shares, and invoice statuses."
        icon={IndianRupee}
      />

      <div className="overflow-hidden rounded-2xl border border-border bg-primary-lighter shadow-lg">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border">
            <thead className="bg-primary-lighter/50">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Candidate / Job</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Company</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Recruiter</th>
                <th className="px-6 py-4 text-right text-xs font-semibold text-muted uppercase tracking-wider">Offered CTC</th>
                <th className="px-6 py-4 text-right text-xs font-semibold text-muted uppercase tracking-wider">Expected DOJ</th>
                <th className="px-6 py-4 text-right text-xs font-semibold text-muted uppercase tracking-wider">Total Value</th>
                {isAdmin && (
                  <th className="px-6 py-4 text-right text-xs font-semibold text-muted uppercase tracking-wider">Our Share</th>
                )}
                {isAdmin && (
                  <th className="px-6 py-4 text-left text-xs font-semibold text-muted uppercase tracking-wider">Associate Partner</th>
                )}
                <th className="px-6 py-4 text-center text-xs font-semibold text-muted uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {placements.map((p) => (
                <tr key={p.id} className="hover:bg-primary/50 transition-colors group">
                  <td className="whitespace-nowrap px-6 py-4">
                    <div className="text-sm font-bold text-light group-hover:text-accent transition-colors">
                      {p.candidate.firstName} {p.candidate.lastName}
                    </div>
                    <div className="text-xs text-muted mt-1">{p.job.title}</div>
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm text-light font-medium">{p.company.name}</td>
                  <td className="whitespace-nowrap px-6 py-4 text-sm text-muted">{p.recruiter ? p.recruiter.name || p.recruiter.email : 'Admin (Direct)'}</td>
                  <td className="whitespace-nowrap px-6 py-4 text-right text-sm text-light font-medium">₹{(p.offeredCTC).toLocaleString('en-IN')}</td>
                  <td className="whitespace-nowrap px-6 py-4 text-right text-sm text-light font-medium">
                    {p.expectedJoiningDate ? new Date(p.expectedJoiningDate).toLocaleDateString() : '—'}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-right text-sm text-accent font-bold">₹{(p.placementValue).toLocaleString('en-IN')}</td>
                  {isAdmin && (
                    <td className="whitespace-nowrap px-6 py-4 text-right text-sm text-light font-bold">
                      {(() => {
                        const opsAmount = (p as any).operationsPayout?.amount ?? 0
                        const retained = calculateTalentonusRetainedShare(p.talentonusShare, opsAmount)
                        return (
                          <div>
                            <div>₹{retained.toLocaleString('en-IN')}</div>
                            {opsAmount > 0 && (
                              <div className="text-[10px] font-medium text-muted">
                                of ₹{p.talentonusShare.toLocaleString('en-IN')} stack
                              </div>
                            )}
                          </div>
                        )
                      })()}
                    </td>
                  )}
                  {isAdmin && (
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-muted">
                      {(p as any).operationsPayout?.associatePartner ? (
                        <div>
                          <div className="font-medium text-light">
                            {(p as any).operationsPayout.associatePartner.name ||
                              (p as any).operationsPayout.associatePartner.email}
                          </div>
                          <div className="text-[10px] text-muted">
                            ₹{((p as any).operationsPayout.amount || 0).toLocaleString('en-IN')} &bull; {(p as any).operationsPayout.status}
                          </div>
                        </div>
                      ) : (
                        "None (Talentonus)"
                      )}
                    </td>
                  )}
                  <td className="whitespace-nowrap px-6 py-4 text-center">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase border
                      ${useBrandTheme ? (
                        p.status === 'SELECTED' ? 'bg-[#F5F5F5] text-[#0D0D0D] border-[#0D0D0D]/20' :
                        p.status === 'JOINED' ? 'bg-[#D91035]/10 text-[#D91035] border-[#D91035]/25' :
                        p.status === 'INVOICE_GENERATED' ? 'bg-[#0D0D0D]/5 text-[#676767] border-[#0D0D0D]/15' :
                        p.status === 'INVOICE_PAID' ? 'bg-[#0D0D0D]/10 text-[#0D0D0D] border-[#0D0D0D]/25' :
                        p.status === 'RECRUITER_PAID' ? 'bg-[#0D0D0D] text-[#FFFFFF] border-[#0D0D0D]' : ''
                      ) : (
                        p.status === 'SELECTED' ? 'bg-blue-900/20 text-blue-400 border-blue-800/30' :
                        p.status === 'JOINED' ? 'bg-accent/10 text-accent border-accent/20' :
                        p.status === 'INVOICE_GENERATED' ? 'bg-yellow-900/20 text-yellow-400 border-yellow-800/30' :
                        p.status === 'INVOICE_PAID' ? 'bg-green-900/20 text-green-400 border-green-800/30' :
                        p.status === 'RECRUITER_PAID' ? 'bg-purple-900/20 text-purple-400 border-purple-800/30' : ''
                      )}
                    `}>
                      {p.status.replace('_', ' ')}
                    </span>
                  </td>
                </tr>
              ))}
              {placements.length === 0 && (
                <tr>
                  <td colSpan={isAdmin ? 9 : 7} className="px-6 py-12 text-sm text-muted text-center">
                    No placements recorded yet. Move a candidate to "SELECTED" status to create a placement.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
