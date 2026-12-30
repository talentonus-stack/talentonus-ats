import { Suspense } from "react"
import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { authOptions } from "@/lib/auth"
import { IndianRupee } from "lucide-react"
import PageHeader from "@/components/PageHeader"
import { calculateTalentonusRetainedShare } from "@/lib/payoutCalculations"
import { logSectionPerf, measureDb, startPerfTimer } from "@/lib/perf"

export const dynamic = "force-dynamic"

function PlacementsTableSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-primary-lighter shadow-lg p-6 space-y-4 animate-pulse" aria-busy="true">
      <div className="h-5 w-44 rounded bg-[#0D0D0D]/10" />
      {Array.from({ length: 6 }).map((_, idx) => (
        <div key={idx} className="h-12 w-full rounded-lg bg-[#F5F5F5]" />
      ))}
    </div>
  )
}

async function PlacementsTableSection({
  isAdmin,
  useBrandTheme,
}: {
  isAdmin: boolean
  useBrandTheme: boolean
}) {
  const startedAt = startPerfTimer()
  const { data: placementRows, dbMs, coldPool } = await measureDb(() =>
    prisma.$queryRaw<
      {
        id: string
        offeredCTC: number
        expectedJoiningDate: Date | null
        placementValue: number
        talentonusShare: number
        recruiterShare: number
        recruiterPaymentStatus: string
        status: string
        candidateFirstName: string
        candidateLastName: string | null
        companyName: string
        jobTitle: string
        recruiterId: string | null
        recruiterName: string | null
        recruiterEmail: string | null
        opsAmount: number | null
        opsStatus: string | null
        opsPartnerId: string | null
        opsPartnerName: string | null
        opsPartnerEmail: string | null
      }[]
    >`
      SELECT
        p."id",
        p."offeredCTC",
        p."expectedJoiningDate",
        p."placementValue",
        p."talentonusShare",
        p."recruiterShare",
        p."recruiterPaymentStatus",
        p."status"::text AS "status",
        c."firstName" AS "candidateFirstName",
        c."lastName" AS "candidateLastName",
        comp."name" AS "companyName",
        j."title" AS "jobTitle",
        r."id" AS "recruiterId",
        r."name" AS "recruiterName",
        r."email" AS "recruiterEmail",
        op."amount" AS "opsAmount",
        op."status"::text AS "opsStatus",
        ap."id" AS "opsPartnerId",
        ap."name" AS "opsPartnerName",
        ap."email" AS "opsPartnerEmail"
      FROM "Placement" p
      INNER JOIN "Candidate" c ON c."id" = p."candidateId"
      INNER JOIN "Company" comp ON comp."id" = p."companyId"
      INNER JOIN "Job" j ON j."id" = p."jobId"
      LEFT JOIN "User" r ON r."id" = p."recruiterId"
      LEFT JOIN "OperationsPayout" op ON op."placementId" = p."id"
      LEFT JOIN "User" ap ON ap."id" = op."associatePartnerId"
      ORDER BY p."createdAt" DESC
    `
  )

  const placements = placementRows.map((row) => ({
    id: row.id,
    offeredCTC: row.offeredCTC,
    expectedJoiningDate: row.expectedJoiningDate ? new Date(row.expectedJoiningDate) : null,
    placementValue: isAdmin ? row.placementValue : 0,
    // Security: Strip internal Talentonus margins if the user is an Associate Partner
    talentonusShare: isAdmin ? row.talentonusShare : 0,
    recruiterShare: isAdmin ? row.recruiterShare : 0,
    recruiterPaymentStatus: row.recruiterPaymentStatus,
    status: row.status,
    candidate: {
      firstName: row.candidateFirstName,
      lastName: row.candidateLastName,
    },
    company: {
      name: row.companyName,
    },
    job: {
      title: row.jobTitle,
    },
    recruiter: row.recruiterId
      ? {
          id: row.recruiterId,
          name: row.recruiterName,
          email: row.recruiterEmail || "",
        }
      : null,
    ...(isAdmin && row.opsPartnerId
      ? {
          operationsPayout: {
            amount: row.opsAmount ?? 0,
            status: row.opsStatus,
            associatePartner: {
              id: row.opsPartnerId,
              name: row.opsPartnerName,
              email: row.opsPartnerEmail || "",
            },
          },
        }
      : {}),
  }))

  logSectionPerf({
    route: "/placements",
    section: "PlacementsTable",
    startedAt,
    coldPool,
    dbMs,
    queries: 1,
  })

  return (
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
              {isAdmin && (
                <th className="px-6 py-4 text-right text-xs font-semibold text-muted uppercase tracking-wider">Total Value</th>
              )}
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
                {isAdmin && (
                  <td className="whitespace-nowrap px-6 py-4 text-right text-sm text-accent font-bold">₹{(p.placementValue).toLocaleString('en-IN')}</td>
                )}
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
                <td colSpan={isAdmin ? 9 : 6} className="px-6 py-12 text-sm text-muted text-center">
                  No placements recorded yet. Move a candidate to &quot;SELECTED&quot; status to create a placement.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default async function PlacementsPage() {
  const session = await getServerSession(authOptions)
  const role = (session?.user as { role?: string } | undefined)?.role
  if (!session || !role || !["ADMIN", "ASSOCIATE_PARTNER"].includes(role)) {
    redirect("/login")
  }

  const isAdmin = role === "ADMIN"
  const useBrandTheme = isAdmin || role === "ASSOCIATE_PARTNER"

  return (
    <div className="animate-fade-in max-w-7xl mx-auto">
      <PageHeader
        title="Placements & Revenue"
        description="Track candidate placements, revenue shares, and invoice statuses."
        icon={IndianRupee}
      />

      <Suspense fallback={<PlacementsTableSkeleton />}>
        <PlacementsTableSection isAdmin={isAdmin} useBrandTheme={useBrandTheme} />
      </Suspense>
    </div>
  )
}
