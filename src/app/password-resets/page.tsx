import { authOptions } from "@/lib/auth"
import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { PasswordResetStatus } from "@prisma/client"
import PasswordResetsClient from "./PasswordResetsClient"
import PageHeader from "@/components/PageHeader"
import { KeyRound } from "lucide-react"

export const dynamic = "force-dynamic"

export default async function PasswordResetsPage() {
  const session = await getServerSession(authOptions)
  if (!session || (session.user as any).role !== "ADMIN") {
    redirect("/login")
  }

  let requests: {
    id: string
    status: PasswordResetStatus
    createdAt: Date
    updatedAt: Date
    user: { name: string | null; email: string }
  }[] = []
  try {
    const rows = await prisma.$queryRaw<
      {
        id: string
        status: PasswordResetStatus
        createdAt: Date
        updatedAt: Date
        userName: string | null
        userEmail: string
      }[]
    >`
      SELECT
        r."id",
        r."status"::text AS "status",
        r."createdAt",
        r."updatedAt",
        u."name" AS "userName",
        u."email" AS "userEmail"
      FROM "PasswordResetRequest" r
      INNER JOIN "User" u ON u."id" = r."userId"
      ORDER BY r."createdAt" DESC
    `

    requests = rows.map((row) => ({
      id: row.id,
      status: row.status,
      createdAt: new Date(row.createdAt),
      updatedAt: new Date(row.updatedAt),
      user: {
        name: row.userName,
        email: row.userEmail,
      },
    }))
  } catch (e) {
    console.error("Database connection failed, showing empty reset requests list", e)
  }

  return (
    <div className="animate-fade-in max-w-7xl mx-auto">
      <PageHeader
        title="Password Reset Requests"
        description="Manage recruiter password reset requests."
        icon={KeyRound}
      />
      <div className="mt-8 flex flex-col">
        <PasswordResetsClient initialRequests={requests} />
      </div>
    </div>
  )
}
