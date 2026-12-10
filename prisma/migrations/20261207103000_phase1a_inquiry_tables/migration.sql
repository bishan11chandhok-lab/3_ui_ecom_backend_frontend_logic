-- CreateEnum
CREATE TYPE "InquiryStatus" AS ENUM ('NEW', 'IN_REVIEW', 'QUOTED', 'CLOSED');

-- CreateEnum
CREATE TYPE "CustomerType" AS ENUM ('VEHICLE_OWNER', 'MECHANIC_WORKSHOP', 'DEALER_RETAILER', 'DISTRIBUTOR_IMPORTER', 'OTHER');

-- CreateEnum
CREATE TYPE "PreferredContactMethod" AS ENUM ('EMAIL', 'WHATSAPP', 'TELEGRAM', 'PHONE');

-- CreateTable
CREATE TABLE "inquiries" (
    "id" UUID NOT NULL,
    "reference_number" VARCHAR(40) NOT NULL,
    "user_id" UUID,
    "full_name" VARCHAR(160) NOT NULL,
    "company_name" VARCHAR(180),
    "country_code" VARCHAR(2) NOT NULL,
    "dial_code" VARCHAR(16),
    "phone_number" VARCHAR(50),
    "email" VARCHAR(255),
    "customer_type" "CustomerType" NOT NULL DEFAULT 'OTHER',
    "preferred_contact_method" "PreferredContactMethod" NOT NULL DEFAULT 'EMAIL',
    "additional_requirements" TEXT,
    "privacy_accepted" BOOLEAN NOT NULL DEFAULT false,
    "language_code" VARCHAR(10) NOT NULL DEFAULT 'en',
    "status" "InquiryStatus" NOT NULL DEFAULT 'NEW',
    "admin_notes" TEXT,
    "submitted_ip_hash" VARCHAR(128),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "inquiries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inquiry_items" (
    "id" UUID NOT NULL,
    "inquiry_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "stokes_part_number" VARCHAR(80) NOT NULL,
    "product_name" VARCHAR(255) NOT NULL,
    "oem_numbers" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "notes" VARCHAR(500),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inquiry_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inquiry_drafts" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "inquiry_drafts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inquiry_draft_items" (
    "id" UUID NOT NULL,
    "draft_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "notes" VARCHAR(500),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "inquiry_draft_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "inquiries_reference_number_key" ON "inquiries"("reference_number");

-- CreateIndex
CREATE INDEX "inquiries_status_created_at_idx" ON "inquiries"("status", "created_at");

-- CreateIndex
CREATE INDEX "inquiries_user_id_created_at_idx" ON "inquiries"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "inquiries_country_code_idx" ON "inquiries"("country_code");

-- CreateIndex
CREATE INDEX "inquiry_items_inquiry_id_idx" ON "inquiry_items"("inquiry_id");

-- CreateIndex
CREATE INDEX "inquiry_items_product_id_idx" ON "inquiry_items"("product_id");

-- CreateIndex
CREATE UNIQUE INDEX "inquiry_drafts_user_id_key" ON "inquiry_drafts"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "inquiry_draft_items_draft_id_product_id_key" ON "inquiry_draft_items"("draft_id", "product_id");

-- AddForeignKey
ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_country_code_fkey" FOREIGN KEY ("country_code") REFERENCES "countries"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inquiry_items" ADD CONSTRAINT "inquiry_items_inquiry_id_fkey" FOREIGN KEY ("inquiry_id") REFERENCES "inquiries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inquiry_items" ADD CONSTRAINT "inquiry_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inquiry_drafts" ADD CONSTRAINT "inquiry_drafts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inquiry_draft_items" ADD CONSTRAINT "inquiry_draft_items_draft_id_fkey" FOREIGN KEY ("draft_id") REFERENCES "inquiry_drafts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inquiry_draft_items" ADD CONSTRAINT "inquiry_draft_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

