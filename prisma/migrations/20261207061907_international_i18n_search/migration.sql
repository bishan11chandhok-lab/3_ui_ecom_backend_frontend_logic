-- AlterTable
ALTER TABLE "countries" ADD COLUMN     "dial_code" VARCHAR(16),
ADD COLUMN     "flag_emoji" VARCHAR(16),
ADD COLUMN     "postal_regex" VARCHAR(160),
ADD COLUMN     "region" VARCHAR(60),
ADD COLUMN     "registration_allowed" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "shipping_allowed" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "vat_rate_pct" SET DEFAULT 0.00;

-- AlterTable
ALTER TABLE "currencies" ADD COLUMN     "rate_source" VARCHAR(60) NOT NULL DEFAULT 'manual',
ADD COLUMN     "rate_updated_at" TIMESTAMPTZ(6),
ALTER COLUMN "exchange_rate_from_eur" SET DATA TYPE DECIMAL(12,6);

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "preferred_currency" VARCHAR(3) NOT NULL DEFAULT 'EUR',
ADD COLUMN     "preferred_locale" VARCHAR(10) NOT NULL DEFAULT 'EN';

-- CreateTable
CREATE TABLE "category_translations" (
    "id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "language_code" VARCHAR(10) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "short_label" VARCHAR(100) NOT NULL,
    "tagline" VARCHAR(160) NOT NULL,
    "description" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "category_translations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "category_translations_category_id_language_code_key" ON "category_translations"("category_id", "language_code");

-- CreateIndex
CREATE INDEX "countries_is_active_registration_allowed_shipping_allowed_idx" ON "countries"("is_active", "registration_allowed", "shipping_allowed");

-- AddForeignKey
ALTER TABLE "category_translations" ADD CONSTRAINT "category_translations_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "category_translations" ADD CONSTRAINT "category_translations_language_code_fkey" FOREIGN KEY ("language_code") REFERENCES "languages"("code") ON DELETE RESTRICT ON UPDATE CASCADE;
