import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { getPrisma } from "../src/config/database.js";

const app = createApp();

describe("STOKES EUROCAT Phase 2 CRM, Quotations, Tracking & Retention", () => {
  const createdEmails: string[] = [];
  const distCode = `DIST-TEST-${Date.now()}`;

  afterAll(async () => {
    const prisma = getPrisma();
    await prisma.distributor.deleteMany({ where: { code: distCode } }).catch(() => {});
    if (createdEmails.length > 0) {
      await prisma.productNotificationSubscription
        .deleteMany({ where: { email: { in: createdEmails } } })
        .catch(() => {});
      await prisma.user.deleteMany({ where: { email: { in: createdEmails } } }).catch(() => {});
    }
  });

  it("blocks unauthorized access to all Phase 2 admin CRM and quotation endpoints", async () => {
    for (const ep of [
      "/api/v1/admin/crm/dashboard",
      "/api/v1/admin/customers",
      "/api/v1/admin/quotations",
      "/api/v1/admin/distributors",
      "/api/v1/admin/follow-ups",
      "/api/v1/admin/reports",
    ]) {
      const res = await request(app).get(ep);
      expect(res.status).toBe(401);
    }
  });

  it("supports end-to-end guest inquiry tracking, distributor matching, quotation PDF, follow-ups, and notifications", async () => {
    const prisma = getPrisma();
    const adminEmail = `crm-admin-${Date.now()}@stokes-eurocat.test`;
    createdEmails.push(adminEmail);

    const adminAgent = request.agent(app);
    await adminAgent.post("/api/v1/auth/register").send({
      firstName: "CRM",
      lastName: "Admin",
      email: adminEmail,
      password: "StrongPassword123!",
      confirmPassword: "StrongPassword123!",
      countryCode: "DE",
      customerType: "WORKSHOP",
      termsAccepted: true,
    });
    const superRole = await prisma.role.findUniqueOrThrow({ where: { code: "SUPER_ADMIN" } });
    await prisma.user.update({
      where: { email: adminEmail },
      data: { roleId: superRole.id, emailVerified: true },
    });

    // 1. Create regional distributor for CH
    const distRes = await adminAgent.put("/api/v1/admin/distributors").send({
      code: distCode,
      name: "Swiss Alpine Auto Parts AG",
      email: "sales@swissalpine.test",
      supportedCountries: ["CH"],
      isActive: true,
    });
    expect(distRes.status).toBe(200);

    // 2. Submit guest inquiry from CH -> auto-creates CustomerProfile, assigns Swiss distributor, returns trackingToken
    const guestEmail = `swiss-buyer-${Date.now()}@workshop.ch`;
    createdEmails.push(guestEmail);
    const inqRes = await request(app)
      .post("/api/v1/inquiries")
      .send({
        fullName: "Marc Keller",
        companyName: "Keller Garage AG",
        countryCode: "CH",
        dialCode: "+41",
        phoneNumber: "441234567",
        email: guestEmail,
        customerType: "MECHANIC_WORKSHOP",
        preferredContactMethod: "EMAIL",
        privacyAccepted: true,
        languageCode: "de",
        items: [{ productId: "prod-stk-shk-1042", quantity: 3 }],
      });
    expect(inqRes.status).toBe(201);
    const { id: inquiryId, referenceNumber, trackingToken } = inqRes.body.data;
    expect(trackingToken).toBeTruthy();

    // 3. Reject predictable reference number as tracking token
    const badTrack = await request(app).get(
      `/api/v1/inquiries/track?token=${encodeURIComponent(referenceNumber)}`,
    );
    expect([400, 404]).toContain(badTrack.status);

    // 4. Track inquiry with secure token (must not leak adminNotes)
    await adminAgent.patch(`/api/v1/admin/inquiries/${inquiryId}`).send({
      status: "ASSIGNED",
      adminNotes: "CONFIDENTIAL INTERNAL MARGIN NOTE",
      note: "Assigned to Swiss distributor",
    });

    const trackRes = await request(app).get(
      `/api/v1/inquiries/track?token=${encodeURIComponent(trackingToken)}`,
    );
    expect(trackRes.status).toBe(200);
    expect(trackRes.body.data.referenceNumber).toBe(referenceNumber);
    expect(trackRes.body.data.status).toBe("ASSIGNED");
    expect(trackRes.body.data).not.toHaveProperty("adminNotes");

    // 5. Create private quotation & download STOKES GERMANY PDF
    const detailRes = await adminAgent.get(`/api/v1/admin/inquiries/${inquiryId}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.assignedDistributor.code).toBe(distCode);
    const item = detailRes.body.data.items[0];

    const quoteCreate = await adminAgent.post("/api/v1/admin/quotations").send({
      inquiryId,
      currencyCode: "CHF",
      discountAmount: 15,
      taxAmount: 25,
      shippingAmount: 30,
      paymentTerms: "Net 14 Days",
      deliveryEstimate: "3-5 Business Days",
      items: [
        {
          productId: item.productId,
          stokesPartNumber: item.stokesPartNumber,
          productName: item.productName,
          quantity: item.quantity,
          unitPrice: 110,
        },
      ],
    });
    expect(quoteCreate.status).toBe(201);
    const quotationId = quoteCreate.body.data.id;

    const pdfRes = await adminAgent.get(`/api/v1/admin/quotations/${quotationId}/pdf`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers["content-type"]).toContain("application/pdf");
    expect(pdfRes.body.subarray(0, 4).toString("ascii")).toBe("%PDF");

    // 6. CRM Dashboard, Reports & Excel Export
    const crmDash = await adminAgent.get("/api/v1/admin/crm/dashboard");
    expect(crmDash.status).toBe(200);
    expect(crmDash.body.data.totalInquiries).toBeGreaterThan(0);

    const reports = await adminAgent.get("/api/v1/admin/reports");
    expect(reports.status).toBe(200);

    const xlsxRes = await adminAgent.get("/api/v1/admin/inquiries/export");
    expect(xlsxRes.status).toBe(200);

    // 7. Voluntary Product Notification Subscription & Unsubscribe
    const subRes = await request(app)
      .post("/api/v1/notifications/subscribe")
      .send({
        email: guestEmail,
        preferredBrands: ["BMW"],
        preferredCategories: ["shock-absorbers"],
        preferredLanguage: "de",
        channel: "EMAIL",
        consentGiven: true,
      });
    expect(subRes.status).toBe(201);
    const unsubToken = subRes.body.data.unsubscribeToken;

    const unsubRes = await request(app).post(
      `/api/v1/notifications/unsubscribe?token=${encodeURIComponent(unsubToken)}`,
    );
    expect(unsubRes.status).toBe(200);
    expect(unsubRes.body.data.unsubscribed).toBe(true);
  });
});
