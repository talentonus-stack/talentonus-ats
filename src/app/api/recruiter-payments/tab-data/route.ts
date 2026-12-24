import { NextRequest, NextResponse } from "next/server"
import { Prisma } from "@prisma/client"
import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import prisma from "@/lib/prisma"
import { buildServerTimingHeader, logPerf, measureDb } from "@/lib/perf"

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const reqStart = performance.now()
  const session = await getServerSession(authOptions)
  const sessionUser = session?.user as { id?: string; role?: string } | undefined

  if (!session || !sessionUser?.role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  if (!["ADMIN", "ASSOCIATE_PARTNER"].includes(sessionUser.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const isAdmin = sessionUser.role === "ADMIN"
  const currentUserId = sessionUser.id || ""
  const tab = request.nextUrl.searchParams.get("tab")

  if (tab === "operations") {
    const {
      data: [operationsPayoutRows, unallocatedPlacementRows],
      dbMs,
      coldPool,
    } = await measureDb(() =>
      Promise.all([
        prisma.$queryRaw<
          {
            id: string
            placementId: string | null
            associatePartnerId: string
            candidateName: string
            companyName: string
            amount: number
            status: string
            paidDate: Date | null
            partnerName: string | null
            partnerEmail: string
            applicationStatus: string | null
          }[]
        >`
          SELECT
            op."id",
            op."placementId",
            op."associatePartnerId",
            op."candidateName",
            op."companyName",
            op."amount",
            op."status"::text AS "status",
            op."paidDate",
            ap."name" AS "partnerName",
            ap."email" AS "partnerEmail",
            app."status"::text AS "applicationStatus"
          FROM "OperationsPayout" op
          INNER JOIN "User" ap ON ap."id" = op."associatePartnerId"
          LEFT JOIN "Placement" p ON p."id" = op."placementId"
          LEFT JOIN "Application" app ON app."id" = p."applicationId"
          ${isAdmin ? Prisma.empty : Prisma.sql`WHERE op."associatePartnerId" = ${currentUserId}`}
          ORDER BY op."createdAt" DESC
        `,
        isAdmin
          ? prisma.$queryRaw<
              {
                id: string
                talentonusShare: number
                candidateFirstName: string
                candidateLastName: string | null
                companyName: string
              }[]
            >`
              SELECT
                p."id",
                p."talentonusShare",
                c."firstName" AS "candidateFirstName",
                c."lastName" AS "candidateLastName",
                comp."name" AS "companyName"
              FROM "Placement" p
              INNER JOIN "Candidate" c ON c."id" = p."candidateId"
              INNER JOIN "Company" comp ON comp."id" = p."companyId"
              LEFT JOIN "OperationsPayout" op ON op."placementId" = p."id"
              WHERE op."id" IS NULL
              ORDER BY p."createdAt" DESC
            `
          : Promise.resolve([]),
      ])
    )

    const operationsPayouts = operationsPayoutRows.map((row) => ({
      id: row.id,
      placementId: row.placementId,
      associatePartnerId: row.associatePartnerId,
      candidateName: row.candidateName,
      companyName: row.companyName,
      amount: row.amount,
      status: row.status,
      paidDate: row.paidDate ? new Date(row.paidDate).toISOString() : null,
      associatePartner: {
        id: row.associatePartnerId,
        name: row.partnerName,
        email: row.partnerEmail,
      },
      placement: row.applicationStatus
        ? { application: { status: row.applicationStatus } }
        : null,
    }))

    const unallocatedPlacements = unallocatedPlacementRows.map((row) => ({
      id: row.id,
      talentonusShare: row.talentonusShare,
      candidate: {
        firstName: row.candidateFirstName,
        lastName: row.candidateLastName,
      },
      company: {
        name: row.companyName,
      },
    }))

    const totalMs = performance.now() - reqStart
    logPerf({
      route: "/api/recruiter-payments/tab-data",
      section: "operations",
      coldPool,
      dbMs,
      renderMs: Math.max(0, totalMs - dbMs),
      totalMs,
      queries: isAdmin ? 2 : 1,
    })

    return NextResponse.json(
      { operationsPayouts, unallocatedPlacements },
      {
        headers: {
          "Cache-Control": "no-store",
          "Server-Timing": buildServerTimingHeader(dbMs, totalMs, coldPool),
        },
      }
    )
  }

  if (tab === "audit") {
    if (!isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { data: auditLogRows, dbMs, coldPool } = await measureDb(() =>
      prisma.$queryRaw<
        {
          id: string
          placementId: string
          createdAt: Date
          actionType: string
          previousRecruiterShare: number | null
          newRecruiterShare: number | null
          previousOperationsShare: number | null
          newOperationsShare: number | null
          candidateFirstName: string | null
          candidateLastName: string | null
          companyName: string | null
          changedById: string | null
          changedByName: string | null
          changedByEmail: string | null
          prevRecId: string | null
          prevRecName: string | null
          prevRecEmail: string | null
          newRecId: string | null
          newRecName: string | null
          newRecEmail: string | null
          prevApId: string | null
          prevApName: string | null
          prevApEmail: string | null
          newApId: string | null
          newApName: string | null
          newApEmail: string | null
        }[]
      >`
        SELECT
          a."id",
          a."placementId",
          a."createdAt",
          a."actionType",
          a."previousRecruiterShare",
          a."newRecruiterShare",
          a."previousOperationsShare",
          a."newOperationsShare",
          c."firstName" AS "candidateFirstName",
          c."lastName" AS "candidateLastName",
          comp."name" AS "companyName",
          cb."id" AS "changedById",
          cb."name" AS "changedByName",
          cb."email" AS "changedByEmail",
          pr."id" AS "prevRecId",
          pr."name" AS "prevRecName",
          pr."email" AS "prevRecEmail",
          nr."id" AS "newRecId",
          nr."name" AS "newRecName",
          nr."email" AS "newRecEmail",
          pa."id" AS "prevApId",
          pa."name" AS "prevApName",
          pa."email" AS "prevApEmail",
          na."id" AS "newApId",
          na."name" AS "newApName",
          na."email" AS "newApEmail"
        FROM "PayoutAllocationAudit" a
        LEFT JOIN "Placement" p ON p."id" = a."placementId"
        LEFT JOIN "Candidate" c ON c."id" = p."candidateId"
        LEFT JOIN "Company" comp ON comp."id" = p."companyId"
        LEFT JOIN "User" cb ON cb."id" = a."changedById"
        LEFT JOIN "User" pr ON pr."id" = a."previousRecruiterId"
        LEFT JOIN "User" nr ON nr."id" = a."newRecruiterId"
        LEFT JOIN "User" pa ON pa."id" = a."previousAssociatePartnerId"
        LEFT JOIN "User" na ON na."id" = a."newAssociatePartnerId"
        ORDER BY a."createdAt" DESC
        LIMIT 100
      `.catch(() => [])
    )

    const auditLogs = auditLogRows.map((row) => ({
      id: row.id,
      placementId: row.placementId,
      createdAt: new Date(row.createdAt).toISOString(),
      actionType: row.actionType,
      previousRecruiterShare: row.previousRecruiterShare,
      newRecruiterShare: row.newRecruiterShare,
      previousOperationsShare: row.previousOperationsShare,
      newOperationsShare: row.newOperationsShare,
      placement: row.candidateFirstName
        ? {
            candidate: {
              firstName: row.candidateFirstName,
              lastName: row.candidateLastName,
            },
            company: row.companyName ? { name: row.companyName } : null,
          }
        : null,
      changedBy: row.changedById
        ? { id: row.changedById, name: row.changedByName, email: row.changedByEmail || "" }
        : null,
      previousRecruiter: row.prevRecId
        ? { id: row.prevRecId, name: row.prevRecName, email: row.prevRecEmail || "" }
        : null,
      newRecruiter: row.newRecId
        ? { id: row.newRecId, name: row.newRecName, email: row.newRecEmail || "" }
        : null,
      previousAssociatePartner: row.prevApId
        ? { id: row.prevApId, name: row.prevApName, email: row.prevApEmail || "" }
        : null,
      newAssociatePartner: row.newApId
        ? { id: row.newApId, name: row.newApName, email: row.newApEmail || "" }
        : null,
    }))

    const totalMs = performance.now() - reqStart
    logPerf({
      route: "/api/recruiter-payments/tab-data",
      section: "audit",
      coldPool,
      dbMs,
      renderMs: Math.max(0, totalMs - dbMs),
      totalMs,
      queries: 1,
    })

    return NextResponse.json(
      { auditLogs },
      {
        headers: {
          "Cache-Control": "no-store",
          "Server-Timing": buildServerTimingHeader(dbMs, totalMs, coldPool),
        },
      }
    )
  }

  return NextResponse.json({ error: "Invalid tab parameter" }, { status: 400 })
}
