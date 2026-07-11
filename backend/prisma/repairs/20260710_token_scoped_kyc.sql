DROP INDEX IF EXISTS "KycApplication_walletAddress_key";

ALTER TABLE "KycApplication"
    ADD COLUMN IF NOT EXISTS "tokenContract" TEXT,
    ADD COLUMN IF NOT EXISTS "assetId" TEXT,
    ADD COLUMN IF NOT EXISTS "assetSymbol" TEXT,
    ADD COLUMN IF NOT EXISTS "requestedAmount" TEXT,
    ADD COLUMN IF NOT EXISTS "requiredTopics" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[],
    ADD COLUMN IF NOT EXISTS "missingTopics" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[],
    ADD COLUMN IF NOT EXISTS "trustedIssuers" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN IF NOT EXISTS "assignedIssuerWallet" TEXT;

CREATE INDEX IF NOT EXISTS "KycApplication_tokenContract_idx"
    ON "KycApplication"("tokenContract");

CREATE INDEX IF NOT EXISTS "KycApplication_assignedIssuerWallet_idx"
    ON "KycApplication"("assignedIssuerWallet");

CREATE UNIQUE INDEX IF NOT EXISTS "KycApplication_walletAddress_tokenContract_key"
    ON "KycApplication"("walletAddress", "tokenContract");
