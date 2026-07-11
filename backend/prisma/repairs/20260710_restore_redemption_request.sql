CREATE TABLE IF NOT EXISTS "RedemptionRequest" (
    "id" TEXT NOT NULL,
    "requestId" INTEGER NOT NULL,
    "tokenContract" TEXT NOT NULL,
    "assetId" INTEGER NOT NULL,
    "requester" TEXT NOT NULL,
    "amount" TEXT NOT NULL,
    "reason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "txHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "approvedAt" TIMESTAMP(3),
    "approvedBy" TEXT,
    "rejectedAt" TIMESTAMP(3),
    "rejectedBy" TEXT,
    "rejectionReason" TEXT,

    CONSTRAINT "RedemptionRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "RedemptionRequest_tokenContract_idx"
    ON "RedemptionRequest"("tokenContract");

CREATE INDEX IF NOT EXISTS "RedemptionRequest_status_idx"
    ON "RedemptionRequest"("status");

CREATE INDEX IF NOT EXISTS "RedemptionRequest_requester_idx"
    ON "RedemptionRequest"("requester");

CREATE UNIQUE INDEX IF NOT EXISTS "RedemptionRequest_tokenContract_requestId_key"
    ON "RedemptionRequest"("tokenContract", "requestId");
