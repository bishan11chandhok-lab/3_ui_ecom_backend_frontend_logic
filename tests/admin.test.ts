import { describe, it, expect, afterAll } from "vitest";
import request from "supertest";
import * as XLSX from "xlsx";
import { createApp } from "../src/app.js";
import { disconnectDatabase, getPrisma } from "../src/config/database.js";

const app = createApp();
const customerEmail = `adm-cust-${Date.now()}@stokes-eurocat.test`;
const adminEmail = `adm-super-${Date.now()}@stokes-eurocat.test`;
const inviteeEmail = `adm-staff-${Date.now()}@stokes-eurocat.test`;
const customRoleCode = `CAT_ED_${Date.now().toString().slice(-5)}`;
const createdPartNum = `STK-ADM-${Date.now().toString().slice(-6)}`;
const importedPartNum = `STK-IMP-${Date.now().toString().slice(-6)}`;

describe("STOKES EUROCAT Phase 3.2 & 3.3 Admin API", () => {
  afterAll(async () => {
    const prisma = getPrisma();
    await prisma.product.deleteMany({
      where: { stokesPartNumber: { in: [createdPartNum, importedPartNum] } },
    });
    await prisma.employeeInvitation.deleteMany({
      where: { email: inviteeEmail },
    });
    await prisma.user.deleteMany({
      where: { email: { in: [customerEmail, adminEmail, inviteeEmail] } },
    });
    await prisma.role.deleteMany({
      where: { code: customRoleCode },
    });
    await prisma.urlRedirect.deleteMany({
      where: { sourcePath: "/eurocat/old-test-path" },
    });
    await disconnectDatabase();
  });

  it("blocks unauthenticated and CUSTOMER access to /api/v1/admin/*", async () => {
    const unauth = await request(app).get("/api/v1/admin/dashboard");
    expect(unauth.status).toBe(401);

    const custAgent = request.agent(app);
    await custAgent.post("/api/v1/auth/register").send({
      firstName: "Regular",
      lastName: "Customer",
      email: customerEmail,
      password: "Password123!",
      confirmPassword: "Password123!",
      termsAccepted: true,
    });

    const forbidden = await custAgent.get("/api/v1/admin/dashboard");
    expect(forbidden.status).toBe(403);
  });

  it("supports full product lifecycle, HIDDEN visibility, custom RBAC, invites, temp password, media & 67-col XLSX", async () => {
    const prisma = getPrisma();
    const adminAgent = request.agent(app);
    await adminAgent.post("/api/v1/auth/register").send({
      firstName: "Super",
      lastName: "Admin",
      email: adminEmail,
      password: "AdminPassword123!",
      confirmPassword: "AdminPassword123!",
      termsAccepted: true,
    });
    const superRole = await prisma.role.findUniqueOrThrow({ where: { code: "SUPER_ADMIN" } });
    await prisma.user.update({
      where: { email: adminEmail },
      data: { roleId: superRole.id, emailVerified: true },
    });

    // Dashboard stats
    const dash = await adminAgent.get("/api/v1/admin/dashboard");
    expect(dash.status).toBe(200);
    expect(dash.body.data.counts.totalProducts).toBeGreaterThanOrEqual(16);
    expect(dash.body.data.counts.totalCategories).toBe(10);

    const cat = await prisma.category.findFirstOrThrow();
    const variant = await prisma.vehicleVariant.findFirstOrThrow();

    // Create DRAFT product
    const createProd = await adminAgent.post("/api/v1/admin/products").send({
      stokesPartNumber: createdPartNum,
      slug: createdPartNum.toLowerCase(),
      name: "Admin Test Shock Strut",
      categoryId: cat.id,
      shortDescription: "Test short description",
      description: "Test full description",
      weightGrams: 4200,
      lengthMm: 500,
      widthMm: 150,
      heightMm: 150,
      status: "DRAFT",
      unitPriceEur: 149.5,
      stockQuantity: 12,
    });
    expect(createProd.status).toBe(201);
    const productId = createProd.body.data.id;
    const slug = createdPartNum.toLowerCase();

    // Duplicate part number blocked with 409
    const dupProd = await adminAgent.post("/api/v1/admin/products").send({
      stokesPartNumber: createdPartNum,
      slug: `${slug}-2`,
      name: "Dup",
      categoryId: cat.id,
      shortDescription: "Dup",
      description: "Dup",
      weightGrams: 100,
      lengthMm: 100,
      widthMm: 100,
      heightMm: 100,
    });
    expect(dupProd.status).toBe(409);

    // Publish product -> visible in public API & sitemap
    const pubRes = await adminAgent.patch(`/api/v1/admin/products/${productId}/status`).send({
      status: "PUBLISHED",
    });
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.isPublished).toBe(true);

    const publicVisible = await request(app).get(`/api/v1/products/${slug}`);
    expect(publicVisible.status).toBe(200);
    expect(publicVisible.body.data.stokesPartNumber).toBe(createdPartNum);

    const sitemapLive = await request(app).get("/api/v1/sitemap/products");
    expect(sitemapLive.status).toBe(200);
    expect(sitemapLive.body.data.products.some((s: { slug: string }) => s.slug === slug)).toBe(true);

    // Set HIDDEN -> excluded from public API & sitemap, retained in admin
    const hideRes = await adminAgent.patch(`/api/v1/admin/products/${productId}/status`).send({
      status: "HIDDEN",
    });
    expect(hideRes.status).toBe(200);
    expect(hideRes.body.data.isPublished).toBe(false);

    const publicHidden = await request(app).get(`/api/v1/products/${slug}`);
    expect(publicHidden.status).toBe(404);

    // Re-publish for remaining checks
    await adminAgent.patch(`/api/v1/admin/products/${productId}/status`).send({ status: "PUBLISHED" });

    // Add OEM & prevent duplicate
    const oemRes = await adminAgent.post(`/api/v1/admin/products/${productId}/oems`).send({
      manufacturerName: "BMW",
      oemNumber: "3131-6851-999",
      isPrimary: true,
    });
    expect(oemRes.status).toBe(201);
    const dupOem = await adminAgent.post(`/api/v1/admin/products/${productId}/oems`).send({
      manufacturerName: "BMW",
      oemNumber: "31316851999",
    });
    expect(dupOem.status).toBe(409);

    // Assign & verify vehicle compatibility
    const fitRes = await adminAgent.post("/api/v1/admin/compatibility").send({
      productId,
      vehicleVariantIds: [variant.id],
      verificationStatus: "UNVERIFIED",
      source: "admin-test",
    });
    expect(fitRes.status).toBe(201);
    const fitmentId = fitRes.body.data.fitments[0].id;

    const verRes = await adminAgent.patch(`/api/v1/admin/compatibility/${fitmentId}/verify`).send({
      verificationStatus: "VERIFIED",
      evidenceType: "OEM_CATALOG",
      referenceCode: "ETK-2026-01",
      sourceSystem: "STOKES_ADMIN",
    });
    expect(verRes.status).toBe(200);
    expect(verRes.body.data.verificationStatus).toBe("VERIFIED");

    // 67-Column Multi-Sheet XLSX Template & Live Export
    const multiTpl = await adminAgent.get("/api/v1/admin/imports/multi-template?sample=true");
    expect(multiTpl.status).toBe(200);

    const expRes = await adminAgent
      .get("/api/v1/admin/imports/export")
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => cb(null, Buffer.concat(chunks)));
      });
    expect(expRes.status).toBe(200);
    const expWb = XLSX.read(expRes.body as Buffer, { type: "buffer" });
    const headerRow = XLSX.utils.sheet_to_json(expWb.Sheets["Products"]!, { header: 1 })[0] as string[];
    const expRows = XLSX.utils.sheet_to_json(expWb.Sheets["Products"]!) as Record<string, unknown>[];
    expect(expRows.length).toBeGreaterThan(0);
    expect(headerRow.length).toBe(66);
    expect(headerRow[0]).toBe("ID");
    expect(headerRow[65]).toBe("Attribute 6 global");

    // Bulk Excel Import (Dry run + Execute)
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet([
      {
        stokesPartNumber: importedPartNum,
        slug: importedPartNum.toLowerCase(),
        name: "Excel Imported Part",
        categoryCode: cat.code,
        shortDescription: "Imported via xlsx",
        description: "Imported via xlsx",
        weightGrams: 1200,
        lengthMm: 200,
        widthMm: 100,
        heightMm: 100,
        status: "DRAFT",
      },
    ]);
    XLSX.utils.book_append_sheet(wb, ws, "products");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;

    const dryRes = await adminAgent
      .post("/api/v1/admin/imports/run")
      .field("entityType", "products")
      .field("dryRun", "true")
      .attach("file", buf, "import.xlsx");
    expect(dryRes.status).toBe(200);
    expect(dryRes.body.data.createCount).toBe(1);

    const execRes = await adminAgent
      .post("/api/v1/admin/imports/run")
      .field("entityType", "products")
      .field("dryRun", "false")
      .attach("file", buf, "import.xlsx");
    expect(execRes.status).toBe(200);
    expect(execRes.body.data.batchId).toBeTruthy();

    // Media Upload Validation (reject spoofed magic bytes, accept real PNG, delete)
    const badUpload = await adminAgent
      .post("/api/v1/admin/media/upload")
      .attach("file", Buffer.from("not-a-real-png-binary"), {
        filename: "fake.png",
        contentType: "image/png",
      });
    expect(badUpload.status).toBe(400);

    const validPng = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64",
    );
    const okUpload = await adminAgent
      .post("/api/v1/admin/media/upload")
      .field("altText", "Valid Test Part Image")
      .attach("file", validPng, { filename: "part.png", contentType: "image/png" });
    expect(okUpload.status).toBe(201);
    const assetId = okUpload.body.data.id;

    const delMedia = await adminAgent.delete(`/api/v1/admin/media/${assetId}`);
    expect(delMedia.status).toBe(200);

    // Custom Role + Permission Matrix + Employee Invitation + Temp Password
    const roleRes = await adminAgent.post("/api/v1/admin/roles").send({
      code: customRoleCode,
      name: "Catalog Editor",
      permissions: ["products:view", "products:edit"],
    });
    expect(roleRes.status).toBe(201);
    const customRoleId = roleRes.body.data.id;

    const invRes = await adminAgent.post("/api/v1/admin/invitations").send({
      email: inviteeEmail,
      fullName: "Invited Catalog Editor",
      roleId: customRoleId,
    });
    expect(invRes.status).toBe(201);
    const inviteToken = invRes.body.data.devInviteToken;
    expect(inviteToken).toBeTruthy();

    const acceptRes = await request(app).post("/api/v1/auth/accept-invite").send({
      token: inviteToken,
      password: "InitialStaffPassword123!",
    });
    expect(acceptRes.status).toBe(200);
    const staffId = acceptRes.body.data.userId;

    // Issue Temporary Password -> forces password change before admin access
    const tempPwRes = await adminAgent
      .post(`/api/v1/admin/users/${staffId}/password-reset`)
      .send({ mode: "set_temporary_password" });
    expect(tempPwRes.status).toBe(200);
    const tempPw = tempPwRes.body.data.temporaryPassword as string;
    expect(tempPw.length).toBe(24);

    const staffAgent = request.agent(app);
    const staffLogin = await staffAgent.post("/api/v1/auth/login").send({
      email: inviteeEmail,
      password: tempPw,
    });
    expect(staffLogin.status).toBe(200);
    expect(staffLogin.body.data.user.mustChangePassword).toBe(true);

    // Blocked from admin dashboard until password is changed
    const blockedDash = await staffAgent.get("/api/v1/admin/products");
    expect(blockedDash.status).toBe(403);
    expect(blockedDash.body.error.code).toBe("PASSWORD_CHANGE_REQUIRED");

    // Staff changes password -> allowed into permitted /admin/products, forbidden from /admin/users
    const chgRes = await staffAgent.post("/api/v1/auth/change-password").send({
      currentPassword: tempPw,
      newPassword: "NewStrongStaffPassword123!",
    });
    expect(chgRes.status).toBe(200);

    const allowedProducts = await staffAgent.get("/api/v1/admin/products");
    expect(allowedProducts.status).toBe(200);
    const forbiddenRoles = await staffAgent.get("/api/v1/admin/roles");
    expect(forbiddenRoles.status).toBe(403);

    // SEO audit, redirects & audit logs
    const seoAudit = await adminAgent.get("/api/v1/admin/seo/audit");
    expect(seoAudit.status).toBe(200);
    expect(seoAudit.body.data.summary.totalProducts).toBeGreaterThanOrEqual(16);

    const redirRes = await adminAgent.post("/api/v1/admin/seo/redirects").send({
      sourcePath: "/eurocat/old-test-path",
      targetPath: "/eurocat/products",
      statusCode: 301,
    });
    expect(redirRes.status).toBe(201);

    const auditRes = await adminAgent.get("/api/v1/admin/audit-logs");
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.data.items.length).toBeGreaterThan(0);

    // Phase 3.4: Internationalization Bootstrap, Translations, Cart Quote, Search Suggest & Admin Settings
    const bootRes = await request(app).get("/api/v1/i18n/bootstrap");
    expect(bootRes.status).toBe(200);
    expect(bootRes.body.data.countries.length).toBeGreaterThanOrEqual(240);
    expect(bootRes.body.data.currencies.some((c: { code: string }) => c.code === "INR")).toBe(true);
    expect(bootRes.body.data.currencies.some((c: { code: string }) => c.code === "AED")).toBe(true);
    expect(bootRes.body.data.languages.length).toBeGreaterThanOrEqual(12);

    // Save German translation and confirm translated product detail preserves SKU
    const trRes = await adminAgent.put(`/api/v1/admin/products/${productId}/translations`).send({
      languageCode: "de",
      name: "Admin Test Stoßdämpfer DE",
      shortDescription: "Kurze Beschreibung DE",
      description: "Vollständige Beschreibung DE",
    });
    expect(trRes.status).toBe(200);

    const localizedProd = await request(app).get(`/api/v1/products/${slug}?lang=de`);
    expect(localizedProd.status).toBe(200);
    expect(localizedProd.body.data.name).toBe("Admin Test Stoßdämpfer DE");
    expect(localizedProd.body.data.stokesPartNumber).toBe(createdPartNum);

    // Search suggestion prioritizes exact SKU & handles partial names
    const suggestSku = await request(app).get(`/api/v1/search/suggest?q=${createdPartNum}`);
    expect(suggestSku.status).toBe(200);
    expect(suggestSku.body.data[0].stokesPartNumber).toBe(createdPartNum);
    expect(suggestSku.body.data[0].matchBadge).toBe("Exact SKU");

    // Backend cart currency quote is disabled in Phase 1A
    const quoteRes = await request(app).post("/api/v1/i18n/quote-cart").send({
      items: [{ productId, quantity: 2 }],
      currencyCode: "INR",
      countryCode: "DE",
    });
    expect(quoteRes.status).toBe(410);
    expect(quoteRes.body.error.code).toBe("ECOMMERCE_DISABLED");

    // Admin Inquiries listing & status update
    const inqList = await adminAgent.get("/api/v1/admin/inquiries");
    expect(inqList.status).toBe(200);
    expect(Array.isArray(inqList.body.data.items)).toBe(true);
    if (inqList.body.data.items.length > 0) {
      const firstId = inqList.body.data.items[0].id;
      const upd = await adminAgent
        .patch(`/api/v1/admin/inquiries/${firstId}/status`)
        .send({ status: "IN_REVIEW" });
      expect(upd.status).toBe(200);
      expect(upd.body.data.status).toBe("IN_REVIEW");
    }

    // Admin International Settings & Social Links (test write & reset back clean)
    const intlAdmin = await adminAgent.get("/api/v1/admin/settings/international");
    expect(intlAdmin.status).toBe(200);

    const socialUpdate = await adminAgent.put("/api/v1/admin/settings/social-links").send({
      youtubeUrl: "https://www.youtube.com",
      instagramUrl: "",
      facebookUrl: "",
      xUrl: "",
    });
    expect(socialUpdate.status).toBe(200);
    await adminAgent.put("/api/v1/admin/settings/social-links").send({
      youtubeUrl: "",
      instagramUrl: "",
      facebookUrl: "",
      xUrl: "",
    });
  });
});
