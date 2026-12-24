import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import Link from "next/link"
import prisma from "@/lib/prisma"
import { SAFE_USER_PROFILE_SELECT } from "@/lib/userSelects"
import { authOptions } from "@/lib/auth"
import { Users, FileText, CheckCircle, Briefcase , IndianRupee } from "lucide-react"

export const dynamic = "force-dynamic"


export default async function RecruiterDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions)
  if (!session || !["ADMIN", "ASSOCIATE_PARTNER"].includes((session.user as any).role)) {
    redirect("/login")
  }
  const isAdmin = (session.user as any).role === "ADMIN"
  const useBrandTheme = isAdmin || (session.user as { role?: string }).role === "ASSOCIATE_PARTNER"

  const { id } = await params;

  const [recruiterUser, bankDetails, totalCandidates, applicationStatusGroups] = await Promise.all([
    prisma.user.findUnique({
      where: { id },
      select: SAFE_USER_PROFILE_SELECT,
    }),
    prisma.bankDetails.findUnique({
      where: { userId: id },
      select: {
        accountName: true,
        bankName: true,
        accountNumber: true,
        ifscCode: true,
        cancelledChequeUrl: true,
      },
    }),
    prisma.candidate.count({ where: { recruiterId: id } }),
    prisma.$queryRaw<{ status: string; count: bigint | number }[]>`
      SELECT a."status"::text AS "status", COUNT(*) AS "count"
      FROM "Application" a
      INNER JOIN "Candidate" c ON c."id" = a."candidateId"
      WHERE c."recruiterId" = ${id}
      GROUP BY a."status"
    `,
  ])

  if (!recruiterUser) {
    redirect("/recruiters")
  }

  const recruiter = { ...recruiterUser, bankDetails }

  let totalApplications = 0
  let selectedCandidates = 0
  let joinedCandidates = 0
  for (const group of applicationStatusGroups) {
    const count = Number(group.count)
    totalApplications += count
    if (group.status === "SELECTED") selectedCandidates = count
    if (group.status === "JOINED") joinedCandidates = count
  }

  const stats = [
    { name: "Total Candidates Submitted", value: totalCandidates, icon: Users, color: "text-accent", bg: "bg-accent/10" },
    { name: "Total Applications", value: totalApplications, icon: FileText, color: "text-accent", bg: "bg-accent/10" },
    { name: "Selected Candidates", value: selectedCandidates, icon: CheckCircle, color: "text-accent", bg: "bg-accent/10" },
    { name: "Joined Candidates", value: joinedCandidates, icon: Briefcase, color: "text-accent", bg: "bg-accent/10" },
  ]

  return (
    <div className="max-w-6xl mx-auto animate-fade-in">
      <div className="flex justify-between items-center mb-8 border-b border-border pb-4">
        <div>
          <h1 className="text-3xl font-bold text-light">{recruiter.name}</h1>
          <p className="text-sm text-muted mt-1">Recruiter Details & Performance Overview</p>
        </div>
        <Link href="/recruiters" prefetch={false} className="text-sm font-medium text-accent hover:text-accent-hover transition-colors">
          &larr; Back to Recruiters
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="md:col-span-1 bg-primary-lighter p-6 rounded-2xl shadow-lg border border-border">
          <h2 className="text-lg font-semibold text-light mb-4 border-b border-border pb-2">Profile Information</h2>
          <div className="space-y-4 text-sm">
            <div>
              <span className="block text-muted font-semibold uppercase tracking-wider text-xs mb-1">Email Address</span>
              <span className="text-light font-medium">{recruiter.email}</span>
            </div>
            <div>
              <span className="block text-muted font-semibold uppercase tracking-wider text-xs mb-1">Mobile Number</span>
              <span className="text-light font-medium">{recruiter.mobile || "Not specified"}</span>
            </div>
            <div>
              <span className="block text-muted font-semibold uppercase tracking-wider text-xs mb-1">Location</span>
              <span className="text-light font-medium">{recruiter.location || "Not specified"}</span>
            </div>
            <div>
              <span className="block text-muted font-semibold uppercase tracking-wider text-xs mb-1">Account Status</span>
              <span className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold mt-1 border ${
                useBrandTheme
                  ? recruiter.status === 'ACTIVE'
                    ? 'bg-[#0D0D0D]/5 text-[#0D0D0D] border-[#0D0D0D]/20'
                    : 'bg-[#D91035]/10 text-[#D91035] border-[#D91035]/25'
                  : recruiter.status === 'ACTIVE'
                    ? 'bg-green-900/20 text-green-400 border-green-800/30'
                    : 'bg-red-900/20 text-red-400 border-red-800/30'
              }`}>
                {recruiter.status}
              </span>
            </div>
            <div>
              <span className="block text-muted font-semibold uppercase tracking-wider text-xs mb-1">Registered On</span>
              <span className="text-light font-medium">{new Date(recruiter.createdAt).toLocaleDateString()}</span>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-border">
            <Link href={`/recruiters/${id}/edit`} prefetch={false} className="block w-full text-center bg-primary hover:bg-border text-light font-medium py-2 rounded-lg border border-border transition-colors">
              Edit Recruiter Profile
            </Link>
          </div>
        </div>


        <div className="md:col-span-2 space-y-6">

          <div className="bg-primary-lighter rounded-2xl shadow-lg border border-border p-6">
            <h2 className="text-lg font-semibold text-light mb-4 border-b border-border pb-2 flex items-center gap-2">
              <IndianRupee className="w-5 h-5 text-accent" /> Commercial & Payment Terms
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              <div>
                <span className="block text-xs font-medium text-muted uppercase tracking-wider mb-1">Commission %</span>
                <span className="text-light font-bold text-lg">{recruiter.commissionPercentage || 0}%</span>
              </div>
              <div>
                <span className="block text-xs font-medium text-muted uppercase tracking-wider mb-1">Payment Terms</span>
                <span className="text-light font-medium">{recruiter.paymentTermsDays ? `${recruiter.paymentTermsDays} Days` : 'Not Set'}</span>
              </div>
              <div className="col-span-2">
                <span className="block text-xs font-medium text-muted uppercase tracking-wider mb-1">Release Condition</span>
                <span className="text-light font-medium">{recruiter.paymentReleaseCondition || 'Not Set'}</span>
              </div>
              <div>
                <span className="block text-xs font-medium text-muted uppercase tracking-wider mb-1">Recruiter Type</span>
                <span className="text-light font-medium">{recruiter.recruiterType || 'Not Set'}</span>
              </div>
              <div>
                <span className="block text-xs font-medium text-muted uppercase tracking-wider mb-1">Agreement Signed</span>
                <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase border ${
                  useBrandTheme
                    ? recruiter.agreementSigned
                      ? 'bg-[#0D0D0D]/5 text-[#0D0D0D] border-[#0D0D0D]/20'
                      : 'bg-[#D91035]/10 text-[#D91035] border-[#D91035]/25'
                    : recruiter.agreementSigned
                      ? 'bg-green-900/20 text-green-400 border-green-800/30'
                      : 'bg-red-900/20 text-red-400 border-red-800/30'
                }`}>
                  {recruiter.agreementSigned ? 'Yes' : 'No'}
                </span>
              </div>
              <div>
                <span className="block text-xs font-medium text-muted uppercase tracking-wider mb-1">Agreement Date</span>
                <span className="text-light font-medium">{recruiter.agreementDate ? new Date(recruiter.agreementDate).toLocaleDateString() : 'Not Set'}</span>
              </div>
              <div>
                <span className="block text-xs font-medium text-muted uppercase tracking-wider mb-1">Expiry Date</span>
                <span className="text-light font-medium">{recruiter.agreementExpiryDate ? new Date(recruiter.agreementExpiryDate).toLocaleDateString() : 'Not Set'}</span>
              </div>
            </div>
          </div>

          {/* Bank Details */}
          <div className="bg-primary-lighter rounded-2xl shadow-lg border border-border p-6">
            <h2 className="text-lg font-semibold text-light mb-4 border-b border-border pb-2 flex items-center gap-2">
              <FileText className="w-5 h-5 text-accent" /> Bank Details
            </h2>
            {recruiter.bankDetails ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                  <div>
                    <span className="block text-xs font-medium text-muted uppercase tracking-wider mb-1">Account Holder Name</span>
                    <span className="text-light font-medium">{recruiter.bankDetails.accountName}</span>
                  </div>
                  <div>
                    <span className="block text-xs font-medium text-muted uppercase tracking-wider mb-1">Bank Name</span>
                    <span className="text-light font-medium">{recruiter.bankDetails.bankName}</span>
                  </div>
                  <div>
                    <span className="block text-xs font-medium text-muted uppercase tracking-wider mb-1">Account Number</span>
                    <span className="text-light font-medium font-mono">
                      {recruiter.bankDetails.accountNumber}
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs font-medium text-muted uppercase tracking-wider mb-1">IFSC Code</span>
                    <span className="text-light font-medium">{recruiter.bankDetails.ifscCode}</span>
                  </div>
                </div>
                {recruiter.bankDetails.cancelledChequeUrl && (
                  <div className="mt-4 pt-4 border-t border-border/50">
                    <a href={recruiter.bankDetails.cancelledChequeUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-xs font-bold text-accent hover:text-accent-hover transition-colors">
                      <FileText className="w-4 h-4" /> View Cancelled Cheque / Document
                    </a>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-sm text-muted">No bank details added by the recruiter.</div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

            {stats.map((stat) => (
              <div
                key={stat.name}
                className="overflow-hidden rounded-2xl bg-primary-lighter px-4 py-5 shadow-lg border border-border"
              >
                <div className="flex items-center">
                  <div className={`flex-shrink-0 rounded-xl p-3 border border-border/50 ${stat.bg}`}>
                    <stat.icon className={`h-6 w-6 ${stat.color}`} aria-hidden="true" />
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dt className="truncate text-sm font-medium text-muted">{stat.name}</dt>
                    <dd>
                      <div className="text-2xl font-bold text-light">{stat.value}</div>
                    </dd>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

    </div>
  )
}
