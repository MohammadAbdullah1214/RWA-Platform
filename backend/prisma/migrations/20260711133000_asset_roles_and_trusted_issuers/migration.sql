ALTER TABLE "Asset"
    ADD COLUMN IF NOT EXISTS "tokenOwner" TEXT,
    ADD COLUMN IF NOT EXISTS "tokenController" TEXT,
    ADD COLUMN IF NOT EXISTS "trustedIssuers" JSONB;
