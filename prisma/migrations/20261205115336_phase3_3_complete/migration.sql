-- AlterEnum
ALTER TYPE "ProductStatus" ADD VALUE 'HIDDEN';

-- AlterTable
ALTER TABLE "product_images" ADD COLUMN     "caption" VARCHAR(255),
ADD COLUMN     "media_asset_id" UUID;

-- AlterTable
ALTER TABLE "product_prices" ADD COLUMN     "sale_ends_at" TIMESTAMPTZ(6),
ADD COLUMN     "sale_price" DECIMAL(12,2),
ADD COLUMN     "sale_starts_at" TIMESTAMPTZ(6);

-- AlterTable
ALTER TABLE "product_specifications" ADD COLUMN     "is_global" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "is_visible" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "allow_reviews" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "backorders_allowed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "brand_name" VARCHAR(120),
ADD COLUMN     "button_text" VARCHAR(100),
ADD COLUMN     "cross_sell_product_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "external_url" VARCHAR(500),
ADD COLUMN     "grouped_product_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "gtin" VARCHAR(60),
ADD COLUMN     "legacy_metadata" JSONB,
ADD COLUMN     "menu_order" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "no_index" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "og_description" VARCHAR(360),
ADD COLUMN     "og_image_url" VARCHAR(500),
ADD COLUMN     "og_title" VARCHAR(200),
ADD COLUMN     "parent_product_id" UUID,
ADD COLUMN     "product_type" VARCHAR(40) NOT NULL DEFAULT 'simple',
ADD COLUMN     "purchase_note" TEXT,
ADD COLUMN     "shipping_class" VARCHAR(60),
ADD COLUMN     "shipping_restrictions" VARCHAR(255),
ADD COLUMN     "sold_individually" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "tax_class" VARCHAR(60),
ADD COLUMN     "tax_status" VARCHAR(30) NOT NULL DEFAULT 'taxable',
ADD COLUMN     "upsell_product_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "visibility" VARCHAR(30) NOT NULL DEFAULT 'visible';

-- AlterTable
ALTER TABLE "roles" ADD COLUMN     "is_system" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "permissions" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "mfa_enabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "must_change_password" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "suspended_at" TIMESTAMPTZ(6);

-- CreateTable
CREATE TABLE "employee_invitations" (
    "id" UUID NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "full_name" VARCHAR(160) NOT NULL,
    "role_id" UUID NOT NULL,
    "token_hash" VARCHAR(255) NOT NULL,
    "invited_by_user_id" UUID NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "accepted_at" TIMESTAMPTZ(6),
    "revoked_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "employee_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_assets" (
    "id" UUID NOT NULL,
    "filename" VARCHAR(255) NOT NULL,
    "original_name" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(120) NOT NULL,
    "media_type" VARCHAR(20) NOT NULL DEFAULT 'IMAGE',
    "size_bytes" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "storage_driver" VARCHAR(20) NOT NULL DEFAULT 'local',
    "storage_path" VARCHAR(500) NOT NULL,
    "public_url" VARCHAR(500) NOT NULL,
    "thumbnail_url" VARCHAR(500),
    "alt_text" VARCHAR(255),
    "caption" VARCHAR(255),
    "uploaded_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "employee_invitations_token_hash_key" ON "employee_invitations"("token_hash");

-- CreateIndex
CREATE INDEX "employee_invitations_email_idx" ON "employee_invitations"("email");

-- CreateIndex
CREATE UNIQUE INDEX "media_assets_filename_key" ON "media_assets"("filename");

-- CreateIndex
CREATE INDEX "media_assets_media_type_idx" ON "media_assets"("media_type");

-- AddForeignKey
ALTER TABLE "product_images" ADD CONSTRAINT "product_images_media_asset_id_fkey" FOREIGN KEY ("media_asset_id") REFERENCES "media_assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_invitations" ADD CONSTRAINT "employee_invitations_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
