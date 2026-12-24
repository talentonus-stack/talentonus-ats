import { Prisma } from "@prisma/client"
import { getServerSession } from "next-auth/next"
import { redirect } from "next/navigation"
import prisma from "@/lib/prisma"
import { authOptions } from "@/lib/auth"
import { Wallet } from "lucide-react"
import RecruiterPaymentsClient from "./RecruiterPaymentsClient"
import PageHeader from "@/components/PageHeader"

export const dynamic = "force-dynamic"

export default async function RecruiterPaymentsPage() {
  const session = await getServerSession(authOptions)
  const sessionUser = session?.user as { id?: string; role?: string } | undefined
  if (!session || !sessionUser?.role || !["ADMIN", "ASSOCIATE_PARTNER"].includes(sessionUser.role)) {
    redirect("/login")
  }

  const isAdmin = sessionUser.role === "ADMIN"
  const useBrandTheme = isAdmin || sessionUser.role === "ASSOCIATE_PARTNER"
  const currentUserId = sessionUser.id || ""

  // Fetch all required payout data concurrently with flat SQL joins (5 queries total, single RTT wave)
  const [
    rawPlacementRows,
    operationsPayoutRows,
    unallocatedPlacementRows,
    eligibleRecruiters,
    auditLogRows,
  ] = await Promise.all([
    prisma.$queryRaw<
      {
        id: string
        recruiterId: string
        placementValue: number
        recruiterShare: number
        talentonusShare: number
        recruiterCommissionPercentage: number
        recruiterPaymentStatus: string
        recruiterPaidDate: Date | null
        candidateFirstName: string
        candidateLastName: string | null
        companyName: string
        recruiterName: string | null
        recruiterEmail: string | null
        applicationStatus: string
        opsId: string | null
        opsStatus: string | null
        opsAmount: number | null
        opsPartnerId: string | null
      }[]
    >`
      SELECT
        p."id",
        p."recruiterId",
        p."placementValue",
        p."recruiterShare",
        p."talentonusShare",
        p."recruiterCommissionPercentage",
        p."recruiterPaymentStatus",
        p."recruiterPaidDate",
        c."firstName" AS "candidateFirstName",
        c."lastName" AS "candidateLastName",
        comp."name" AS "companyName",
        r."name" AS "recruiterName",
        r."email" AS "recruiterEmail",
        app."status"::text AS "applicationStatus",
        op."id" AS "opsId",
        op."status"::text AS "opsStatus",
        op."amount" AS "opsAmount",
        op."associatePartnerId" AS "opsPartnerId"
      FROM "Placement" p
      INNER JOIN "Candidate" c ON c."id" = p."candidateId"
      INNER JOIN "Company" comp ON comp."id" = p."companyId"
      INNER JOIN "Application" app ON app."id" = p."applicationId"
      LEFT JOIN "User" r ON r."id" = p."recruiterId"
      LEFT JOIN "OperationsPayout" op ON op."placementId" = p."id"
      WHERE p."recruiterId" IS NOT NULL
      ORDER BY p."createdAt" DESC
    `,
    // Operations Share Payouts: Admin sees all; Associate Partner sees strictly their own allocated earnings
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
    isAdmin
      ? prisma.user.findMany({
          where: { role: { in: ["RECRUITER", "ASSOCIATE_PARTNER"] }, status: "ACTIVE" },
          select: { id: true, name: true, email: true, role: true, commissionPercentage: true },
          orderBy: { name: "asc" },
        })
      : Promise.resolve([]),
    isAdmin
      ? prisma.$queryRaw<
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
      : Promise.resolve([]),
  ])

  const associatePartners = isAdmin
    ? eligibleRecruiters
        .filter((u) => u.role === "ASSOCIATE_PARTNER")
        .map((u) => ({ id: u.id, name: u.name, email: u.email }))
    : []

  // Security: Strip internal Talentonus margins if the user is an Associate Partner
  const placements = rawPlacementRows.map((row) => ({
    id: row.id,
    recruiterId: row.recruiterId,
    placementValue: isAdmin ? row.placementValue : 0,
    recruiterShare: row.recruiterShare,
    talentonusShare: isAdmin ? row.talentonusShare : 0,
    recruiterCommissionPercentage: row.recruiterCommissionPercentage,
    recruiterPaymentStatus: row.recruiterPaymentStatus,
    recruiterPaidDate: row.recruiterPaidDate ? new Date(row.recruiterPaidDate) : null,
    candidate: {
      firstName: row.candidateFirstName,
      lastName: row.candidateLastName,
    },
    company: {
      name: row.companyName,
    },
    recruiter: row.recruiterId
      ? {
          id: row.recruiterId,
          name: row.recruiterName,
          email: row.recruiterEmail || "",
        }
      : null,
    application: { status: row.applicationStatus },
    ...(isAdmin && row.opsId
      ? {
          operationsPayout: {
            id: row.opsId,
            status: row.opsStatus,
            amount: row.opsAmount ?? 0,
            associatePartnerId: row.opsPartnerId,
          },
        }
      : {}),
  }))

  const operationsPayouts = operationsPayoutRows.map((row) => ({
    id: row.id,
    placementId: row.placementId,
    associatePartnerId: row.associatePartnerId,
    candidateName: row.candidateName,
    companyName: row.companyName,
    amount: row.amount,
    status: row.status,
    paidDate: row.paidDate ? new Date(row.paidDate) : null,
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

  const auditLogs = auditLogRows.map((row) => ({
    id: row.id,
    placementId: row.placementId,
    createdAt: new Date(row.createdAt),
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

  return (
    <div className="animate-fade-in max-w-7xl mx-auto">
      <PageHeader
        title="Payout Management"
        description="Manage commission payouts to recruiters and operations partners."
        icon={Wallet}
      />

      <RecruiterPaymentsClient
        placements={placements}
        operationsPayouts={operationsPayouts}
        unallocatedPlacements={unallocatedPlacements}
        eligibleRecruiters={eligibleRecruiters}
        associatePartners={associatePartners}
        auditLogs={auditLogs}
        isAdmin={isAdmin}
        useBrandTheme={useBrandTheme}
      />
    </div>
  )
}
