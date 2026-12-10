import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getPrisma, disconnectDatabase } from "../src/config/database.js";
import { ensureInternationalSeeded } from "../src/services/i18nService.js";
import { normalizeCode, normalizeSlug } from "../src/utils/normalize.js";
import { CATEGORIES } from "../../src/data/categories.js";
import { PRODUCTS } from "../../src/data/products.js";
import { INTERNATIONAL_COUNTRIES } from "../../src/data/countries.js";
import type { StockStatus } from "../src/generated/prisma/enums.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface VehicleFitmentRow {
  startYear: number;
  endYear: number;
  submodels: string[];
}

interface VehicleFitmentModel {
  model: string;
  startYear: number;
  endYear: number;
  years: string;
  rows: VehicleFitmentRow[];
}

type VehicleFitmentData = Record<string, VehicleFitmentModel[]>;

function extractChassisCode(modelName: string): string | null {
  const match = modelName.match(/\(([^)]+)\)/);
  return match ? match[1].trim().slice(0, 60) : null;
}

function mapAvailability(avail: string): StockStatus {
  switch (avail) {
    case "in_stock":
      return "IN_STOCK";
    case "low_stock":
      return "LOW_STOCK";
    case "backorder":
      return "BACKORDER";
    case "out_of_stock":
      return "OUT_OF_STOCK";
    default:
      return "IN_STOCK";
  }
}

async function main() {
  const prisma = getPrisma();
  console.log("Starting STOKES EUROCAT Phase 2 idempotent seed...");
  await ensureInternationalSeeded();

  // 1. Currencies & Languages
  const currencies = [
    { code: "EUR", name: "Euro", symbol: "€", decimalPlaces: 2, exchangeRateEur: 1.0, isActive: true },
    { code: "GBP", name: "British Pound", symbol: "£", decimalPlaces: 2, exchangeRateEur: 0.85, isActive: true },
    { code: "CHF", name: "Swiss Franc", symbol: "CHF", decimalPlaces: 2, exchangeRateEur: 0.95, isActive: true },
    { code: "USD", name: "US Dollar", symbol: "$", decimalPlaces: 2, exchangeRateEur: 1.08, isActive: true },
  ];
  for (const cur of currencies) {
    await prisma.currency.upsert({
      where: { code: cur.code },
      update: cur,
      create: cur,
    });
  }

  await prisma.language.upsert({
    where: { code: "en" },
    update: { name: "English", nativeName: "English", hreflang: "en", isDefault: true, isActive: true },
    create: { code: "en", name: "English", nativeName: "English", hreflang: "en", isDefault: true, isActive: true },
  });

  // 2. Countries (ISO 3166-1 international customer registration & address book), Market & Warehouse
  for (const c of INTERNATIONAL_COUNTRIES) {
    await prisma.country.upsert({
      where: { code: c.code },
      update: { name: c.name, currencyCode: c.currencyCode, vatRatePct: c.vatRatePct, isActive: true },
      create: { code: c.code, name: c.name, currencyCode: c.currencyCode, vatRatePct: c.vatRatePct, isActive: true },
    });
  }

  const market = await prisma.market.upsert({
    where: { code: "EU-DE" },
    update: {
      name: "European Union (Germany Hub)",
      countryCode: "DE",
      currencyCode: "EUR",
      defaultLanguageCode: "en",
      estimatedShippingEur: 14.9,
      freeShippingThresholdEur: 250.0,
      deliveryWindow: "1-3 business days",
      isActive: true,
    },
    create: {
      code: "EU-DE",
      name: "European Union (Germany Hub)",
      countryCode: "DE",
      currencyCode: "EUR",
      defaultLanguageCode: "en",
      estimatedShippingEur: 14.9,
      freeShippingThresholdEur: 250.0,
      deliveryWindow: "1-3 business days",
      isActive: true,
    },
  });

  const warehouse = await prisma.warehouse.upsert({
    where: { code: "DE-HUB-01" },
    update: {
      name: "STOKES European Central Hub",
      countryCode: "DE",
      city: "Frankfurt am Main",
      isPrimary: true,
      isActive: true,
    },
    create: {
      code: "DE-HUB-01",
      name: "STOKES European Central Hub",
      countryCode: "DE",
      city: "Frankfurt am Main",
      isPrimary: true,
      isActive: true,
    },
  });

  // 3. Settings (explicit demo mode) & Roles (Phase 3.1 RBAC)
  await prisma.setting.upsert({
    where: { key: "catalog.demo_mode" },
    update: { value: { enabled: true, label: "Phase 2 Demonstration Catalog" }, description: "Explicit demo mode flag" },
    create: { key: "catalog.demo_mode", value: { enabled: true, label: "Phase 2 Demonstration Catalog" }, description: "Explicit demo mode flag" },
  });

  const roles = [
    { code: "SUPER_ADMIN", name: "Super Administrator", description: "Full system and RBAC administration" },
    { code: "ADMIN", name: "Administrator", description: "Catalog, operations, and user administration" },
    { code: "EMPLOYEE", name: "Staff Employee", description: "Internal catalog and order support" },
    { code: "DEALER", name: "B2B Dealer", description: "Authorized workshop or wholesale dealer" },
    { code: "CUSTOMER", name: "Customer", description: "Default public customer account" },
  ];
  for (const r of roles) {
    await prisma.role.upsert({
      where: { code: r.code },
      update: { name: r.name, description: r.description },
      create: r,
    });
  }

  // 4. Categories
  const categoryMap = new Map<string, string>();
  for (let i = 0; i < CATEGORIES.length; i++) {
    const cat = CATEGORIES[i];
    const record = await prisma.category.upsert({
      where: { code: cat.id },
      update: {
        slug: cat.slug,
        name: cat.name,
        shortLabel: cat.shortLabel,
        tagline: cat.tagline,
        description: cat.description,
        imageUrl: cat.image,
        highlights: cat.specs,
        iconName: cat.iconName,
        sortOrder: i + 1,
        isActive: true,
        canonicalPath: `/eurocat/categories/${cat.slug}`,
      },
      create: {
        code: cat.id,
        slug: cat.slug,
        name: cat.name,
        shortLabel: cat.shortLabel,
        tagline: cat.tagline,
        description: cat.description,
        imageUrl: cat.image,
        highlights: cat.specs,
        iconName: cat.iconName,
        sortOrder: i + 1,
        isActive: true,
        canonicalPath: `/eurocat/categories/${cat.slug}`,
      },
    });
    categoryMap.set(cat.id, record.id);
  }
  console.log(`Upserted ${categoryMap.size} categories.`);

  // 5. Vehicle Master Data (from vehicle-fitment-data.json)
  const fitmentPath = path.resolve(__dirname, "../../src/data/vehicle-fitment-data.json");
  const fitmentData: VehicleFitmentData = JSON.parse(fs.readFileSync(fitmentPath, "utf8"));

  const makeEntries = Object.entries(fitmentData);
  const makeMap = new Map<string, string>();

  for (let i = 0; i < makeEntries.length; i++) {
    const [makeName] = makeEntries[i];
    const slug = normalizeSlug(makeName);
    const makeRecord = await prisma.vehicleMake.upsert({
      where: { slug },
      update: { name: makeName, isActive: true, sortOrder: i + 1 },
      create: { slug, name: makeName, isActive: true, sortOrder: i + 1 },
    });
    makeMap.set(makeName, makeRecord.id);
  }
  console.log(`Upserted ${makeMap.size} vehicle makes.`);

  // Upsert models, generations, and batch-create variants
  const modelIdByMakeAndName = new Map<string, string>();
  const variantRowsToInsert: Array<{
    generationId: string;
    submodelLabel: string;
    startYear: number;
    endYear: number;
  }> = [];

  for (const [makeName, models] of makeEntries) {
    const makeId = makeMap.get(makeName)!;
    for (const mod of models) {
      const modelSlug = normalizeSlug(mod.model);
      const modelRecord = await prisma.vehicleModel.upsert({
        where: { makeId_slug: { makeId, slug: modelSlug } },
        update: { name: mod.model, startYear: mod.startYear, endYear: mod.endYear },
        create: { makeId, slug: modelSlug, name: mod.model, startYear: mod.startYear, endYear: mod.endYear },
      });
      modelIdByMakeAndName.set(`${makeName}::${mod.model}`, modelRecord.id);

      const chassisCode = extractChassisCode(mod.model);
      const genRecord = await prisma.vehicleGeneration.upsert({
        where: { modelId_name: { modelId: modelRecord.id, name: mod.model } },
        update: {
          chassisCode,
          productionStartYear: mod.startYear,
          productionEndYear: mod.endYear,
        },
        create: {
          modelId: modelRecord.id,
          name: mod.model,
          chassisCode,
          productionStartYear: mod.startYear,
          productionEndYear: mod.endYear,
        },
      });

      for (const row of mod.rows) {
        for (const submodel of row.submodels) {
          variantRowsToInsert.push({
            generationId: genRecord.id,
            submodelLabel: submodel.slice(0, 200),
            startYear: row.startYear,
            endYear: row.endYear,
          });
        }
      }
    }
  }

  // Batch insert variants with skipDuplicates for speed & idempotency
  const BATCH_SIZE = 1000;
  for (let i = 0; i < variantRowsToInsert.length; i += BATCH_SIZE) {
    const batch = variantRowsToInsert.slice(i, i + BATCH_SIZE);
    await prisma.vehicleVariant.createMany({
      data: batch,
      skipDuplicates: true,
    });
  }
  console.log(`Processed ${variantRowsToInsert.length} vehicle variants (skipDuplicates).`);

  // 6. Demo Products, Images, Specifications, OEM References, Prices, Inventory, Fitments
  for (const prod of PRODUCTS) {
    const categoryId = categoryMap.get(prod.categoryId);
    if (!categoryId) {
      throw new Error(`Missing categoryId ${prod.categoryId} for product ${prod.id}`);
    }

    const productRecord = await prisma.product.upsert({
      where: { externalId: prod.id },
      update: {
        slug: prod.slug,
        stokesPartNumber: prod.stokesPartNumber,
        normalizedPartNumber: normalizeCode(prod.stokesPartNumber),
        name: prod.name,
        categoryId,
        shortDescription: prod.shortDescription,
        description: prod.description,
        leadTime: prod.leadTime,
        warranty: prod.warranty,
        installationPosition: prod.installationPosition,
        weightGrams: Math.round(prod.weightKg * 1000),
        lengthMm: prod.dimensionsMm.lengthMm,
        widthMm: prod.dimensionsMm.widthMm,
        heightMm: prod.dimensionsMm.heightMm,
        isFeatured: prod.isFeatured,
        isBestSeller: prod.isBestSeller,
        badges: prod.badges,
        isDemo: true,
        isPublished: true,
        canonicalPath: `/eurocat/products/${prod.slug}`,
      },
      create: {
        externalId: prod.id,
        slug: prod.slug,
        stokesPartNumber: prod.stokesPartNumber,
        normalizedPartNumber: normalizeCode(prod.stokesPartNumber),
        name: prod.name,
        categoryId,
        shortDescription: prod.shortDescription,
        description: prod.description,
        leadTime: prod.leadTime,
        warranty: prod.warranty,
        installationPosition: prod.installationPosition,
        weightGrams: Math.round(prod.weightKg * 1000),
        lengthMm: prod.dimensionsMm.lengthMm,
        widthMm: prod.dimensionsMm.widthMm,
        heightMm: prod.dimensionsMm.heightMm,
        isFeatured: prod.isFeatured,
        isBestSeller: prod.isBestSeller,
        badges: prod.badges,
        isDemo: true,
        isPublished: true,
        canonicalPath: `/eurocat/products/${prod.slug}`,
      },
    });

    // Images
    for (let idx = 0; idx < prod.images.length; idx++) {
      await prisma.productImage.upsert({
        where: { productId_url: { productId: productRecord.id, url: prod.images[idx] } },
        update: { altText: prod.name, sortOrder: idx, isPrimary: idx === 0 },
        create: { productId: productRecord.id, url: prod.images[idx], altText: prod.name, sortOrder: idx, isPrimary: idx === 0 },
      });
    }

    // Specifications
    for (let idx = 0; idx < prod.specifications.length; idx++) {
      const spec = prod.specifications[idx];
      const specKey = normalizeSlug(spec.label).slice(0, 120);
      await prisma.productSpecification.upsert({
        where: { productId_specKey: { productId: productRecord.id, specKey } },
        update: { specLabel: spec.label, specValue: spec.value, sortOrder: idx },
        create: { productId: productRecord.id, specKey, specLabel: spec.label, specValue: spec.value, sortOrder: idx },
      });
    }

    // OEM References
    for (let idx = 0; idx < prod.oemNumbers.length; idx++) {
      const oem = prod.oemNumbers[idx];
      const normOem = normalizeCode(oem);
      await prisma.oemReference.upsert({
        where: { productId_normalizedOemNumber: { productId: productRecord.id, normalizedOemNumber: normOem } },
        update: { manufacturerName: "OEM", oemNumber: oem, isPrimary: idx === 0 },
        create: { productId: productRecord.id, manufacturerName: "OEM", oemNumber: oem, normalizedOemNumber: normOem, isPrimary: idx === 0 },
      });
    }

    // Demo Price
    await prisma.productPrice.upsert({
      where: {
        productId_currencyCode_priceTier: {
          productId: productRecord.id,
          currencyCode: "EUR",
          priceTier: "RETAIL",
        },
      },
      update: { amount: prod.demoPriceEur, marketId: market.id, isDemo: true, isActive: true },
      create: {
        productId: productRecord.id,
        marketId: market.id,
        currencyCode: "EUR",
        priceTier: "RETAIL",
        amount: prod.demoPriceEur,
        isDemo: true,
        isActive: true,
      },
    });

    // Demo Inventory
    await prisma.inventory.upsert({
      where: { productId_warehouseId: { productId: productRecord.id, warehouseId: warehouse.id } },
      update: {
        quantityOnHand: prod.stockQuantityDemo,
        stockStatus: mapAvailability(prod.availability),
        isDemo: true,
      },
      create: {
        productId: productRecord.id,
        warehouseId: warehouse.id,
        quantityOnHand: prod.stockQuantityDemo,
        stockStatus: mapAvailability(prod.availability),
        isDemo: true,
      },
    });

    // Compatible Vehicles (link to matching vehicle variants if present in master data)
    for (const cv of prod.compatibleVehicles) {
      const modelId = modelIdByMakeAndName.get(`${cv.make}::${cv.model}`);
      if (!modelId) continue;
      const variants = await prisma.vehicleVariant.findMany({
        where: {
          generation: { modelId },
          startYear: { lte: cv.endYear },
          endYear: { gte: cv.startYear },
        },
        select: { id: true },
      });
      if (variants.length > 0) {
        await prisma.productFitment.createMany({
          data: variants.map((v) => ({
            productId: productRecord.id,
            vehicleVariantId: v.id,
            verificationStatus: "VERIFIED",
            source: "phase1-demo-catalog",
            notes: cv.notes ?? null,
          })),
          skipDuplicates: true,
        });
      }
    }
  }
  console.log(`Upserted ${PRODUCTS.length} demo products with images, specs, OEMs, prices, inventory, and fitments.`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await disconnectDatabase();
  });
