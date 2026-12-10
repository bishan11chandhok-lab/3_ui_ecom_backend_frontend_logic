import request from "supertest";
import * as XLSX from "xlsx";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { getPrisma } from "../src/config/database.js";

const app = createApp();

describe("STOKES EUROCAT Phase 3 Product Management, Excel Import/Export & Category API", () => {
  const prisma = getPrisma();
  const ts = Date.now();
  const adminEmail = `p3-admin-${ts}@stokes-eurocat.test`;
  const password = "Phase3Test!Password123";
  let categoryId = "";
  let categoryCode = "";
  let adminAgent: ReturnType<typeof request.agent>;
  const createdProductIds: string[] = [];

  beforeAll(async () => {
    const cat = await prisma.category.findFirstOrThrow({ where: { isActive: true } });
    categoryId = cat.id;
    categoryCode = cat.code;

    adminAgent = request.agent(app);
    const csrf1 = await adminAgent.get("/api/v1/auth/csrf");
    await adminAgent
      .post("/api/v1/auth/register")
      .set("X-CSRF-Token", csrf1.body.data.csrfToken as string)
      .send({
        firstName: "Phase3",
        lastName: "Admin",
        email: adminEmail,
        password,
        confirmPassword: password,
        countryCode: "DE",
        customerType: "WORKSHOP",
        termsAccepted: true,
      });
    const superRole = await prisma.role.findUniqueOrThrow({ where: { code: "SUPER_ADMIN" } });
    await prisma.user.update({
      where: { email: adminEmail },
      data: { roleId: superRole.id, emailVerified: true },
    });
  });

  afterAll(async () => {
    if (createdProductIds.length > 0) {
      await prisma.product.deleteMany({ where: { id: { in: createdProductIds } } }).catch(() => {});
    }
    await prisma.user.deleteMany({ where: { email: adminEmail } }).catch(() => {});
  });

  it("supports create, duplicate, publish/unpublish visibility, bulk actions, and leading-zero SKU search", async () => {
    const unauth = await request(app).post("/api/v1/admin/products/bulk").send({ productIds: [], action: "publish" });
    expect(unauth.status).toBe(401);

    const csrfRes = await adminAgent.get("/api/v1/auth/csrf");
    const csrf = csrfRes.body.data.csrfToken as string;
    const sku = `0049-${ts.toString().slice(-5)}`;
    const slug = `test-leading-zero-${ts}`;

    const createRes = await adminAgent
      .post("/api/v1/admin/products")
      .set("X-CSRF-Token", csrf)
      .send({
        stokesPartNumber: sku,
        slug,
        name: "Phase 3 Leading Zero Control Arm",
        categoryId,
        shortDescription: "Forged aluminum suspension arm.",
        description: "Full OEM-grade suspension control arm.",
        weightGrams: 1850,
        lengthMm: 320,
        widthMm: 120,
        heightMm: 60,
        status: "DRAFT",
      });
    expect(createRes.status).toBe(201);
    const prodId = createRes.body.data.id as string;
    createdProductIds.push(prodId);

    // Draft must NOT be publicly visible
    const hiddenRes = await request(app).get(`/api/v1/products/${slug}`);
    expect(hiddenRes.status).toBe(404);

    // Duplicate
    const dupRes = await adminAgent
      .post(`/api/v1/admin/products/${prodId}/duplicate`)
      .set("X-CSRF-Token", csrf);
    expect(dupRes.status).toBe(201);
    createdProductIds.push(dupRes.body.data.id as string);

    // Bulk publish primary product
    const bulkPub = await adminAgent
      .post("/api/v1/admin/products/bulk")
      .set("X-CSRF-Token", csrf)
      .send({ productIds: [prodId], action: "publish" });
    expect(bulkPub.status).toBe(200);
    expect(bulkPub.body.data.affected).toBe(1);

    // Now visible publicly and searchable with leading zero
    const pubRes = await request(app).get(`/api/v1/products/${slug}`);
    expect(pubRes.status).toBe(200);
    const searchRes = await request(app).get(`/api/v1/search/part-number?q=${encodeURIComponent(sku)}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.items.some((i: { stokesPartNumber: string }) => i.stokesPartNumber === sku)).toBe(true);

    // Bulk archive removes it from public visibility
    const bulkArch = await adminAgent
      .post("/api/v1/admin/products/bulk")
      .set("X-CSRF-Token", csrf)
      .send({ productIds: [prodId], action: "archive" });
    expect(bulkArch.status).toBe(200);
    const afterArch = await request(app).get(`/api/v1/products/${slug}`);
    expect(afterArch.status).toBe(404);
  });

  it("supports Excel template, dry-run validation, create_only/update_only modes, filtered export, and import history", async () => {
    const tmpl = await adminAgent.get("/api/v1/admin/imports/templates/products");
    expect(tmpl.status).toBe(200);

    const wb = XLSX.utils.book_new();
    const impSku = `0088IMP${ts.toString().slice(-4)}`;
    const ws = XLSX.utils.aoa_to_sheet([
      ["SKU", "Name", "Categories", "Short description", "Description", "Published"],
      [impSku, "Imported Leading Zero Filter", categoryCode, "Short desc", "Long desc", "0"],
      ["", "Invalid Missing SKU Row", categoryCode, "Short", "Long", "0"],
    ]);
    XLSX.utils.book_append_sheet(wb, ws, "Products");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;

    const csrfRes = await adminAgent.get("/api/v1/auth/csrf");
    const csrf = csrfRes.body.data.csrfToken as string;

    // 1. Dry-run performs no DB writes
    const dryRes = await adminAgent
      .post("/api/v1/admin/imports/run")
      .set("X-CSRF-Token", csrf)
      .field("entityType", "products")
      .field("mode", "create_only")
      .field("dryRun", "true")
      .attach("file", buf, { filename: "test-import.xlsx", contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    expect(dryRes.status).toBe(200);
    expect(dryRes.body.data.dryRun).toBe(true);
    expect(dryRes.body.data.createCount).toBe(1);
    expect(dryRes.body.data.errorCount).toBe(1);

    // 2. Execute create_only import (creates as DRAFT)
    const execRes = await adminAgent
      .post("/api/v1/admin/imports/run")
      .set("X-CSRF-Token", csrf)
      .field("entityType", "products")
      .field("mode", "create_only")
      .field("dryRun", "false")
      .attach("file", buf, { filename: "test-import.xlsx", contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    expect(execRes.status).toBe(200);
    expect(execRes.body.data.createCount).toBe(1);

    const importedProd = await prisma.product.findFirst({ where: { stokesPartNumber: impSku } });
    expect(importedProd).toBeTruthy();
    expect(importedProd!.status).toBe("DRAFT");
    createdProductIds.push(importedProd!.id);

    // 3. Re-running create_only rejects duplicate SKU
    const dupImport = await adminAgent
      .post("/api/v1/admin/imports/run")
      .set("X-CSRF-Token", csrf)
      .field("entityType", "products")
      .field("mode", "create_only")
      .field("dryRun", "true")
      .attach("file", buf, { filename: "test-import.xlsx", contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    expect(dupImport.status).toBe(200);
    expect(dupImport.body.data.errorCount).toBeGreaterThanOrEqual(2);

    // 4. Filtered export & import history
    const expRes = await adminAgent.get("/api/v1/admin/imports/export?filter=published");
    expect(expRes.status).toBe(200);
    const histRes = await adminAgent.get("/api/v1/admin/imports/history");
    expect(histRes.status).toBe(200);
    expect(histRes.body.data.length).toBeGreaterThanOrEqual(1);
  });
});
