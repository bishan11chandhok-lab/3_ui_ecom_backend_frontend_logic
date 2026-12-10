-- AlterTable
ALTER TABLE "addresses" ADD COLUMN     "apartment_number" VARCHAR(60),
ADD COLUMN     "state_province" VARCHAR(120);

-- AlterTable
ALTER TABLE "sessions" ADD COLUMN     "last_active_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "remember_me" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "avatar_url" VARCHAR(500),
ADD COLUMN     "country_code" VARCHAR(2),
ADD COLUMN     "customer_type" VARCHAR(40),
ADD COLUMN     "marketing_opt_in" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "notify_order_updates" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notify_promotions" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "terms_accepted_at" TIMESTAMPTZ(6);

-- CreateTable
CREATE TABLE "saved_vehicles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "vehicle_variant_id" UUID NOT NULL,
    "nickname" VARCHAR(100),
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "saved_vehicles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "saved_vehicles_user_id_idx" ON "saved_vehicles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "saved_vehicles_user_id_vehicle_variant_id_key" ON "saved_vehicles"("user_id", "vehicle_variant_id");

-- AddForeignKey
ALTER TABLE "saved_vehicles" ADD CONSTRAINT "saved_vehicles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_vehicles" ADD CONSTRAINT "saved_vehicles_vehicle_variant_id_fkey" FOREIGN KEY ("vehicle_variant_id") REFERENCES "vehicle_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
