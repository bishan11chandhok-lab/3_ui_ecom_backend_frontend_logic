-- AlterTable
ALTER TABLE "media_assets" ADD COLUMN     "cloudinary_asset_id" VARCHAR(120),
ADD COLUMN     "cloudinary_folder" VARCHAR(120),
ADD COLUMN     "cloudinary_public_id" VARCHAR(255),
ADD COLUMN     "duration_sec" DOUBLE PRECISION,
ADD COLUMN     "format" VARCHAR(20),
ADD COLUMN     "resource_type" VARCHAR(20);

-- CreateTable
CREATE TABLE "email_otp_tokens" (
    "id" UUID NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "otp_hash" VARCHAR(255) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "used_at" TIMESTAMPTZ(6),
    "ip_hash" VARCHAR(128),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_otp_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "email_otp_tokens_email_created_at_idx" ON "email_otp_tokens"("email", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "media_assets_cloudinary_public_id_key" ON "media_assets"("cloudinary_public_id");

