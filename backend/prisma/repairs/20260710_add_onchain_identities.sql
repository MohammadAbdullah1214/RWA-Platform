CREATE TABLE IF NOT EXISTS "OnchainIdentity" (
    "id" TEXT NOT NULL,
    "walletAddress" TEXT NOT NULL,
    "onchainIdAddress" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING_REGISTRATION',
    "createTxHash" TEXT,
    "registeredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OnchainIdentity_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "OnchainIdentity_walletAddress_key"
    ON "OnchainIdentity"("walletAddress");

CREATE UNIQUE INDEX IF NOT EXISTS "OnchainIdentity_onchainIdAddress_key"
    ON "OnchainIdentity"("onchainIdAddress");

CREATE INDEX IF NOT EXISTS "OnchainIdentity_status_idx"
    ON "OnchainIdentity"("status");

CREATE INDEX IF NOT EXISTS "OnchainIdentity_onchainIdAddress_idx"
    ON "OnchainIdentity"("onchainIdAddress");
