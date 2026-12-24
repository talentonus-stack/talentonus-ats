import { NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import { buildServerTimingHeader, logPerf, measureDb } from "@/lib/perf"

export const dynamic = "force-dynamic";

export async function GET() {
  const reqStart = performance.now()
  const session = await getServerSession(authOptions)
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  if (!["ADMIN", "ASSOCIATE_PARTNER", "RECRUITER"].includes((session.user as any).role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const userId = (session.user as any).id

  try {
    const { data: notifications, dbMs, coldPool } = await measureDb(() =>
      prisma.notification.findMany({
        where: {
          userId: userId,
          isDismissed: false
        },
        orderBy: { createdAt: 'desc' }
      })
    )

    const totalMs = performance.now() - reqStart
    logPerf({
      route: "/api/notifications",
      section: "list",
      coldPool,
      dbMs,
      renderMs: Math.max(0, totalMs - dbMs),
      totalMs,
      queries: 1,
    })

    return NextResponse.json(notifications, {
      headers: {
        "Server-Timing": buildServerTimingHeader(dbMs, totalMs, coldPool),
      },
    })
  } catch (error: any) {
    console.error("Fetch Notifications Error:", error)
    return NextResponse.json({ error: "Failed to fetch notifications" }, { status: 500 })
  }
}
