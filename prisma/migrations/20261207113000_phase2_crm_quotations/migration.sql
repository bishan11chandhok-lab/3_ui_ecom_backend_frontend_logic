-- CreateEnum
CREATE TYPE "CustomerClassification" AS ENUM ('NEW_CUSTOMER', 'POTENTIAL_CUSTOMER', 'REGULAR_CUSTOMER', 'HIGH_VALUE_CUSTOMER', 'DISTRIBUTOR', 'INACTIVE_CUSTOMER');

-- CreateEnum
CREATE TYPE "QuotationStatus" AS ENUM ('DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'REVISED');

-- CreateEnum
CREATE TYPE "FollowUpPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "InquiryStatus" ADD VALUE 'UNDER_REVIEW';
ALTER TYPE "InquiryStatus" ADD VALUE 'ASSIGNED';
ALTER TYPE "InquiryStatus" ADD VALUE 'CUSTOMER_CONTACTED';
ALTER TYPE "InquiryStatus" ADD VALUE 'QUOTATION_SENT';
ALTER TYPE "InquiryStatus" ADD VALUE 'NEGOTIATION';
ALTER TYPE "InquiryStatus" ADD VALUE 'CONVERTED';
ALTER TYPE "InquiryStatus" ADD VALUE 'CANCELLED';

-- AlterTable
ALTER TABLE "inquiries" ADD COLUMN     "assigned_distributor_id" UUID,
ADD COLUMN     "assigned_sales_rep_id" UUID,
ADD COLUMN     "customer_profile_id" UUID,
ADD COLUMN     "follow_up_date" TIMESTAMPTZ(6),
ADD COLUMN     "tracking_token_hash" VARCHAR(128);

-- CreateTable
CREATE TABLE "distributors" (
    "id" UUID NOT NULL,
    "code" VARCHAR(60) NOT NULL,
    "name" VARCHAR(180) NOT NULL,
    "contact_person" VARCHAR(160),
    "email" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(50),
    "whatsapp_number" VARCHAR(50),
    "telegram_handle" VARCHAR(80),
    "supported_countries" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "distributors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_profiles" (
    "id" UUID NOT NULL,
    "customer_code" VARCHAR(40) NOT NULL,
    "user_id" UUID,
    "full_name" VARCHAR(160) NOT NULL,
    "company_name" VARCHAR(180),
    "country_code" VARCHAR(2) NOT NULL,
    "customer_type" "CustomerType" NOT NULL DEFAULT 'OTHER',
    "email" VARCHAR(255),
    "phone_number" VARCHAR(50),
    "preferred_contact_method" "PreferredContactMethod" NOT NULL DEFAULT 'EMAIL',
    "preferred_language" VARCHAR(10) NOT NULL DEFAULT 'en',
    "classification" "CustomerClassification" NOT NULL DEFAULT 'NEW_CUSTOMER',
    "assigned_sales_rep_id" UUID,
    "assigned_distributor_id" UUID,
    "first_inquiry_at" TIMESTAMPTZ(6),
    "last_inquiry_at" TIMESTAMPTZ(6),
    "total_inquiries" INTEGER NOT NULL DEFAULT 0,
    "confirmed_orders_count" INTEGER NOT NULL DEFAULT 0,
    "internal_notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "customer_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inquiry_status_history" (
    "id" UUID NOT NULL,
    "inquiry_id" UUID NOT NULL,
    "from_status" "InquiryStatus",
    "to_status" "InquiryStatus" NOT NULL,
    "changed_by_id" UUID,
    "changed_by_name" VARCHAR(160),
    "note" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inquiry_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotations" (
    "id" UUID NOT NULL,
    "quotation_number" VARCHAR(40) NOT NULL,
    "inquiry_id" UUID NOT NULL,
    "customer_profile_id" UUID,
    "created_by_id" UUID,
    "currency_code" VARCHAR(3) NOT NULL DEFAULT 'EUR',
    "subtotal_amount" DECIMAL(12,2) NOT NULL,
    "discount_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "tax_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "shipping_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "total_amount" DECIMAL(12,2) NOT NULL,
    "payment_terms" VARCHAR(255),
    "delivery_estimate" VARCHAR(255),
    "commercial_terms" TEXT,
    "valid_until" TIMESTAMPTZ(6),
    "status" "QuotationStatus" NOT NULL DEFAULT 'DRAFT',
    "revision_number" INTEGER NOT NULL DEFAULT 1,
    "pdf_storage_path" VARCHAR(500),
    "sent_via" VARCHAR(40),
    "sent_at" TIMESTAMPTZ(6),
    "customer_response" VARCHAR(40),
    "responded_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "quotations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotation_items" (
    "id" UUID NOT NULL,
    "quotation_id" UUID NOT NULL,
    "product_id" UUID,
    "stokes_part_number" VARCHAR(80) NOT NULL,
    "product_name" VARCHAR(255) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_price" DECIMAL(12,2) NOT NULL,
    "line_total" DECIMAL(12,2) NOT NULL,
    "notes" VARCHAR(500),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quotation_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotation_revisions" (
    "id" UUID NOT NULL,
    "quotation_id" UUID NOT NULL,
    "revision_number" INTEGER NOT NULL,
    "snapshot_json" JSONB NOT NULL,
    "changed_by_id" UUID,
    "change_note" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quotation_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "communication_logs" (
    "id" UUID NOT NULL,
    "inquiry_id" UUID,
    "customer_profile_id" UUID,
    "channel" "PreferredContactMethod" NOT NULL,
    "direction" VARCHAR(20) NOT NULL DEFAULT 'OUTBOUND',
    "recipient" VARCHAR(255),
    "summary" TEXT NOT NULL,
    "logged_by_id" UUID,
    "logged_by_name" VARCHAR(160),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "communication_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "follow_ups" (
    "id" UUID NOT NULL,
    "inquiry_id" UUID,
    "customer_profile_id" UUID,
    "assigned_rep_id" UUID,
    "due_date" TIMESTAMPTZ(6) NOT NULL,
    "priority" "FollowUpPriority" NOT NULL DEFAULT 'MEDIUM',
    "notes" TEXT NOT NULL,
    "is_completed" BOOLEAN NOT NULL DEFAULT false,
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "follow_ups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "distributor_assignment_history" (
    "id" UUID NOT NULL,
    "distributor_id" UUID NOT NULL,
    "inquiry_id" UUID,
    "customer_profile_id" UUID,
    "assigned_by_id" UUID,
    "reason" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "distributor_assignment_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_notification_subscriptions" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "email" VARCHAR(255) NOT NULL,
    "preferred_brands" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferred_categories" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferred_language" VARCHAR(10) NOT NULL DEFAULT 'en',
    "channel" "PreferredContactMethod" NOT NULL DEFAULT 'EMAIL',
    "consent_given" BOOLEAN NOT NULL DEFAULT true,
    "consent_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unsubscribe_token" VARCHAR(128) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "unsubscribed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "product_notification_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consent_records" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "email" VARCHAR(255),
    "consent_type" VARCHAR(60) NOT NULL,
    "granted" BOOLEAN NOT NULL,
    "source" VARCHAR(80) NOT NULL,
    "ip_hash" VARCHAR(128),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consent_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_campaigns" (
    "id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "subject" VARCHAR(255) NOT NULL,
    "body_preview" TEXT NOT NULL,
    "target_brands" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "target_categories" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "language_code" VARCHAR(10) NOT NULL DEFAULT 'en',
    "status" VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    "approved_by_id" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "notification_campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "distributors_code_key" ON "distributors"("code");

-- CreateIndex
CREATE INDEX "distributors_is_active_idx" ON "distributors"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "customer_profiles_customer_code_key" ON "customer_profiles"("customer_code");

-- CreateIndex
CREATE UNIQUE INDEX "customer_profiles_user_id_key" ON "customer_profiles"("user_id");

-- CreateIndex
CREATE INDEX "customer_profiles_email_idx" ON "customer_profiles"("email");

-- CreateIndex
CREATE INDEX "customer_profiles_phone_number_idx" ON "customer_profiles"("phone_number");

-- CreateIndex
CREATE INDEX "customer_profiles_country_code_idx" ON "customer_profiles"("country_code");

-- CreateIndex
CREATE INDEX "customer_profiles_classification_idx" ON "customer_profiles"("classification");

-- CreateIndex
CREATE INDEX "inquiry_status_history_inquiry_id_created_at_idx" ON "inquiry_status_history"("inquiry_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "quotations_quotation_number_key" ON "quotations"("quotation_number");

-- CreateIndex
CREATE INDEX "quotations_inquiry_id_idx" ON "quotations"("inquiry_id");

-- CreateIndex
CREATE INDEX "quotations_customer_profile_id_idx" ON "quotations"("customer_profile_id");

-- CreateIndex
CREATE INDEX "quotations_status_idx" ON "quotations"("status");

-- CreateIndex
CREATE INDEX "quotation_items_quotation_id_idx" ON "quotation_items"("quotation_id");

-- CreateIndex
CREATE INDEX "quotation_revisions_quotation_id_revision_number_idx" ON "quotation_revisions"("quotation_id", "revision_number");

-- CreateIndex
CREATE INDEX "communication_logs_inquiry_id_created_at_idx" ON "communication_logs"("inquiry_id", "created_at");

-- CreateIndex
CREATE INDEX "communication_logs_customer_profile_id_created_at_idx" ON "communication_logs"("customer_profile_id", "created_at");

-- CreateIndex
CREATE INDEX "follow_ups_is_completed_due_date_idx" ON "follow_ups"("is_completed", "due_date");

-- CreateIndex
CREATE INDEX "follow_ups_assigned_rep_id_is_completed_idx" ON "follow_ups"("assigned_rep_id", "is_completed");

-- CreateIndex
CREATE INDEX "distributor_assignment_history_distributor_id_created_at_idx" ON "distributor_assignment_history"("distributor_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "product_notification_subscriptions_email_key" ON "product_notification_subscriptions"("email");

-- CreateIndex
CREATE UNIQUE INDEX "product_notification_subscriptions_unsubscribe_token_key" ON "product_notification_subscriptions"("unsubscribe_token");

-- CreateIndex
CREATE INDEX "product_notification_subscriptions_is_active_idx" ON "product_notification_subscriptions"("is_active");

-- CreateIndex
CREATE INDEX "consent_records_email_consent_type_idx" ON "consent_records"("email", "consent_type");

-- CreateIndex
CREATE UNIQUE INDEX "inquiries_tracking_token_hash_key" ON "inquiries"("tracking_token_hash");

-- CreateIndex
CREATE INDEX "inquiries_customer_profile_id_idx" ON "inquiries"("customer_profile_id");

-- CreateIndex
CREATE INDEX "inquiries_assigned_sales_rep_id_idx" ON "inquiries"("assigned_sales_rep_id");

-- CreateIndex
CREATE INDEX "inquiries_assigned_distributor_id_idx" ON "inquiries"("assigned_distributor_id");

-- AddForeignKey
ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_customer_profile_id_fkey" FOREIGN KEY ("customer_profile_id") REFERENCES "customer_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_assigned_sales_rep_id_fkey" FOREIGN KEY ("assigned_sales_rep_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_assigned_distributor_id_fkey" FOREIGN KEY ("assigned_distributor_id") REFERENCES "distributors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_profiles" ADD CONSTRAINT "customer_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_profiles" ADD CONSTRAINT "customer_profiles_country_code_fkey" FOREIGN KEY ("country_code") REFERENCES "countries"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_profiles" ADD CONSTRAINT "customer_profiles_assigned_sales_rep_id_fkey" FOREIGN KEY ("assigned_sales_rep_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_profiles" ADD CONSTRAINT "customer_profiles_assigned_distributor_id_fkey" FOREIGN KEY ("assigned_distributor_id") REFERENCES "distributors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inquiry_status_history" ADD CONSTRAINT "inquiry_status_history_inquiry_id_fkey" FOREIGN KEY ("inquiry_id") REFERENCES "inquiries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_inquiry_id_fkey" FOREIGN KEY ("inquiry_id") REFERENCES "inquiries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_customer_profile_id_fkey" FOREIGN KEY ("customer_profile_id") REFERENCES "customer_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotation_items" ADD CONSTRAINT "quotation_items_quotation_id_fkey" FOREIGN KEY ("quotation_id") REFERENCES "quotations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotation_items" ADD CONSTRAINT "quotation_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotation_revisions" ADD CONSTRAINT "quotation_revisions_quotation_id_fkey" FOREIGN KEY ("quotation_id") REFERENCES "quotations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communication_logs" ADD CONSTRAINT "communication_logs_inquiry_id_fkey" FOREIGN KEY ("inquiry_id") REFERENCES "inquiries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communication_logs" ADD CONSTRAINT "communication_logs_customer_profile_id_fkey" FOREIGN KEY ("customer_profile_id") REFERENCES "customer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_inquiry_id_fkey" FOREIGN KEY ("inquiry_id") REFERENCES "inquiries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_customer_profile_id_fkey" FOREIGN KEY ("customer_profile_id") REFERENCES "customer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_assigned_rep_id_fkey" FOREIGN KEY ("assigned_rep_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distributor_assignment_history" ADD CONSTRAINT "distributor_assignment_history_distributor_id_fkey" FOREIGN KEY ("distributor_id") REFERENCES "distributors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "distributor_assignment_history" ADD CONSTRAINT "distributor_assignment_history_customer_profile_id_fkey" FOREIGN KEY ("customer_profile_id") REFERENCES "customer_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

