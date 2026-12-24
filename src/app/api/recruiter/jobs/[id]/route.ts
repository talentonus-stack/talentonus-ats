import { NextResponse } from "next/server"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import prisma from "@/lib/prisma"

export const dynamic = "force-dynamic"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  const role = (session?.user as { role?: string } | undefined)?.role

  if (!session || !role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (!["RECRUITER", "ASSOCIATE_PARTNER", "ADMIN"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const { id } = await params

  const job = await prisma.job.findFirst({
    where: {
      id,
      ...(role === "ADMIN" ? {} : { status: "OPEN" }),
    },
    select: {
      id: true,
      description: true,
    },
  })

  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 })
  }

  return NextResponse.json(
    { id: job.id, description: job.description },
    { headers: { "Cache-Control": "no-store" } }
  )
}
