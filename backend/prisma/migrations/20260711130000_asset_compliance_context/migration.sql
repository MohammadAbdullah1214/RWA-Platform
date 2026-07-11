ALTER TABLE "Asset"
    ADD COLUMN IF NOT EXISTS "identityRegistry" TEXT,
    ADD COLUMN IF NOT EXISTS "trustedIssuersRegistry" TEXT,
    ADD COLUMN IF NOT EXISTS "claimTopicsRegistry" TEXT,
    ADD COLUMN IF NOT EXISTS "complianceContract" TEXT,
    ADD COLUMN IF NOT EXISTS "complianceModules" JSONB;
