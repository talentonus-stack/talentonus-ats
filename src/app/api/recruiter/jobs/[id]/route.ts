import { NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import prisma from "@/lib/prisma"
import { buildServerTimingHeader, logPerf, measureDb } from "@/lib/perf"

export const dynamic = "force-dynamic"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const reqStart = performance.now()
  const session = await getServerSession(authOptions)
  const role = (session?.user as { role?: string } | undefined)?.role

  if (!session || !role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (!["RECRUITER", "ASSOCIATE_PARTNER", "ADMIN"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const { id } = await params

  const { data: job, dbMs, coldPool } = await measureDb(() =>
    prisma.job.findFirst({
      where: {
        id,
        ...(role === "ADMIN" ? {} : { status: "OPEN" }),
      },
      select: {
        id: true,
        description: true,
      },
    })
  )

  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 })
  }

  const totalMs = performance.now() - reqStart
  logPerf({
    route: "/api/recruiter/jobs/[id]",
    section: "jobDescription",
    coldPool,
    dbMs,
    renderMs: Math.max(0, totalMs - dbMs),
    totalMs,
    queries: 1,
  })

  return NextResponse.json(
    { id: job.id, description: job.description },
    {
      headers: {
        "Cache-Control": "no-store",
        "Server-Timing": buildServerTimingHeader(dbMs, totalMs, coldPool),
      },
    }
  )
}
