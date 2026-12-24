import { Suspense } from "react"
import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import Link from "next/link"
import { authOptions } from "@/lib/auth"
import { Building2 } from "lucide-react"
import CompanyListClient from "./CompanyListClient"
import { logSectionPerf, measureDb, startPerfTimer } from "@/lib/perf"

export const dynamic = "force-dynamic"

function CompaniesTableSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-primary-lighter shadow-lg p-6 space-y-4 animate-pulse" aria-busy="true">
      <div className="h-5 w-44 rounded bg-[#0D0D0D]/10" />
      {Array.from({ length: 6 }).map((_, idx) => (
        <div key={idx} className="h-12 w-full rounded-lg bg-[#F5F5F5]" />
      ))}
    </div>
  )
}

async function CompaniesTableSection({
  isAdmin,
  useBrandTheme,
}: {
  isAdmin: boolean
  useBrandTheme: boolean
}) {
  const startedAt = startPerfTimer()
  const { data: companies, dbMs, coldPool } = await measureDb(() =>
    prisma.$queryRaw<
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
  )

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

  logSectionPerf({
    route: "/companies",
    section: "CompaniesTable",
    startedAt,
    coldPool,
    dbMs,
    queries: 1,
  })

  return <CompanyListClient companies={companyStats} isAdmin={isAdmin} useBrandTheme={useBrandTheme} />
}

export default async function CompaniesPage() {
  const session = await getServerSession(authOptions)
  const role = (session?.user as { role?: string } | undefined)?.role
  if (!session || !role || !["ADMIN", "ASSOCIATE_PARTNER"].includes(role)) {
    redirect("/login")
  }

  const isAdmin = role === "ADMIN"
  const useBrandTheme = isAdmin || role === "ASSOCIATE_PARTNER"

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

      <Suspense fallback={<CompaniesTableSkeleton />}>
        <CompaniesTableSection isAdmin={isAdmin} useBrandTheme={useBrandTheme} />
      </Suspense>
    </div>
  )
}
