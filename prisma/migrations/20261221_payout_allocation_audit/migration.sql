-- CreateTable
CREATE TABLE IF NOT EXISTS "PayoutAllocationAudit" (
    "id" TEXT NOT NULL,
    "placementId" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "actionType" TEXT NOT NULL,
    "changedById" TEXT NOT NULL,
    "previousRecruiterId" TEXT,
    "newRecruiterId" TEXT,
    "previousAssociatePartnerId" TEXT,
    "newAssociatePartnerId" TEXT,
    "previousRecruiterShare" DOUBLE PRECISION,
    "newRecruiterShare" DOUBLE PRECISION,
    "previousOperationsShare" DOUBLE PRECISION,
    "newOperationsShare" DOUBLE PRECISION,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PayoutAllocationAudit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "PayoutAllocationAudit_placementId_idx" ON "PayoutAllocationAudit"("placementId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "PayoutAllocationAudit_applicationId_idx" ON "PayoutAllocationAudit"("applicationId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "PayoutAllocationAudit_createdAt_idx" ON "PayoutAllocationAudit"("createdAt");

-- AddForeignKey
ALTER TABLE "PayoutAllocationAudit" ADD CONSTRAINT "PayoutAllocationAudit_placementId_fkey" FOREIGN KEY ("placementId") REFERENCES "Placement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayoutAllocationAudit" ADD CONSTRAINT "PayoutAllocationAudit_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayoutAllocationAudit" ADD CONSTRAINT "PayoutAllocationAudit_previousRecruiterId_fkey" FOREIGN KEY ("previousRecruiterId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayoutAllocationAudit" ADD CONSTRAINT "PayoutAllocationAudit_newRecruiterId_fkey" FOREIGN KEY ("newRecruiterId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayoutAllocationAudit" ADD CONSTRAINT "PayoutAllocationAudit_previousAssociatePartnerId_fkey" FOREIGN KEY ("previousAssociatePartnerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayoutAllocationAudit" ADD CONSTRAINT "PayoutAllocationAudit_newAssociatePartnerId_fkey" FOREIGN KEY ("newAssociatePartnerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
