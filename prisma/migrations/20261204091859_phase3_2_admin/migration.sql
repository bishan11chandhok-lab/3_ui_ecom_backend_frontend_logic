-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- AlterTable
ALTER TABLE "product_fitments" ADD COLUMN     "applicable_end_year" INTEGER,
ADD COLUMN     "applicable_start_year" INTEGER,
ADD COLUMN     "engine_restrictions" VARCHAR(255);

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "country_of_origin" VARCHAR(2),
ADD COLUMN     "material" VARCHAR(160),
ADD COLUMN     "status" "ProductStatus" NOT NULL DEFAULT 'PUBLISHED',
ADD COLUMN     "subcategory" VARCHAR(120);
