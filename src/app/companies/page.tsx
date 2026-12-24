import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import Link from "next/link"
import { authOptions } from "@/lib/auth"
import { Building2 } from "lucide-react"
import CompanyListClient from "./CompanyListClient"
import PageHeader from "@/components/PageHeader"

export const dynamic = "force-dynamic"

export default async function CompaniesPage() {
  const session = await getServerSession(authOptions)
  if (!session || !["ADMIN", "ASSOCIATE_PARTNER"].includes((session.user as any).role)) {
    redirect("/login")
  }

  const companies = await prisma.$queryRaw<
    {
      id: string
      name: string
      website: string | null
      status: string
      industry: string | null
      jobsCount: bigint | number
      totalCandidates: bigint | number
      hiredCandidates: bigint | number
    }[]
  >`
    SELECT
      c."id",
      c."name",
      c."website",
      c."status"::text AS "status",
      c."industry",
      COUNT(DISTINCT j."id") AS "jobsCount",
      COUNT(a."id") AS "totalCandidates",
      COUNT(a."id") FILTER (WHERE a."status" = 'JOINED') AS "hiredCandidates"
    FROM "Company" c
    LEFT JOIN "Job" j ON j."companyId" = c."id"
    LEFT JOIN "Application" a ON a."jobId" = j."id"
    GROUP BY c."id", c."name", c."website", c."status", c."industry", c."createdAt"
    ORDER BY c."createdAt" DESC
  `

  // Calculate stats for each company
  const companyStats = companies.map((company) => ({
    id: company.id,
    name: company.name,
    website: company.website,
    status: company.status,
    industry: company.industry,
    _count: { jobs: Number(company.jobsCount) },
    totalCandidates: Number(company.totalCandidates),
    hiredCandidates: Number(company.hiredCandidates),
  }))

  const isAdmin = (session.user as any).role === "ADMIN"
  const useBrandTheme = isAdmin || (session.user as { role?: string }).role === "ASSOCIATE_PARTNER"

  return (
    <div className="animate-fade-in max-w-7xl mx-auto">
      <div className="sm:flex sm:items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-light flex items-center gap-3">
            <Building2 className="w-8 h-8 text-accent" />
            Companies
          </h1>
          <p className="mt-2 text-sm text-muted">Manage client companies, view their jobs, and track hiring performance.</p>
        </div>
        {isAdmin && (
          <div className="mt-4 sm:mt-0">
            <Link
              href="/companies/new"
              className="inline-flex items-center rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-primary hover:bg-accent-hover transition-colors"
            >
              Add Company
            </Link>
          </div>
        )}
      </div>

      <CompanyListClient companies={companyStats} isAdmin={isAdmin} useBrandTheme={useBrandTheme} />
    </div>
  )
}
