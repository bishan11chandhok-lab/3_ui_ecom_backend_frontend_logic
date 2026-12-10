import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { getPrisma } from "../src/config/database.js";

const app = createApp();

describe("STOKES EUROCAT Phase 2 Communication, Email Composer & Inquiry Form API", () => {
  const prisma = getPrisma();
  const ts = Date.now();
  const adminEmail = `p2-admin-${ts}@stokes-eurocat.test`;
  const password = "Phase2Test!Password123";
  let productId = "";
  let adminAgent: ReturnType<typeof request.agent>;

  beforeAll(async () => {
    const product = await prisma.product.findFirst({
      where: { isPublished: true, status: "PUBLISHED" },
      select: { id: true },
    });
    productId = product!.id;

    adminAgent = request.agent(app);
    const csrf1 = await adminAgent.get("/api/v1/auth/csrf");
    await adminAgent
      .post("/api/v1/auth/register")
      .set("X-CSRF-Token", csrf1.body.data.csrfToken as string)
      .send({
        firstName: "Phase2",
        lastName: "Admin",
        email: adminEmail,
        password,
        confirmPassword: password,
        countryCode: "DE",
        customerType: "WORKSHOP",
        termsAccepted: true,
      });

    const superRole = await prisma.role.findUnique({ where: { code: "SUPER_ADMIN" } });
    await prisma.user.update({
      where: { email: adminEmail },
      data: { roleId: superRole!.id, emailVerified: true },
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: adminEmail } }).catch(() => {});
  });

  it("validates WhatsApp, Telegram (@username & phone), and Email inquiry preferences", async () => {
    // 1. Reject EMAIL without email address
    const badEmail = await request(app)
      .post("/api/v1/inquiries")
      .send({
        fullName: "Guest Test",
        countryCode: "DE",
        preferredContactMethod: "EMAIL",
        privacyAccepted: true,
        items: [{ productId, quantity: 1 }],
      });
    expect(badEmail.status).toBe(400);

    // 2. Reject WHATSAPP without phone number
    const badWa = await request(app)
      .post("/api/v1/inquiries")
      .send({
        fullName: "Guest Test",
        countryCode: "DE",
        preferredContactMethod: "WHATSAPP",
        email: "fallback@example.com",
        privacyAccepted: true,
        items: [{ productId, quantity: 1 }],
      });
    expect(badWa.status).toBe(400);

    // 3. Accept TELEGRAM with @username (no phone number required)
    const okTg = await request(app)
      .post("/api/v1/inquiries")
      .send({
        fullName: "Telegram Buyer",
        countryCode: "DE",
        preferredContactMethod: "TELEGRAM",
        phoneNumber: "@stokes_buyer_test",
        privacyAccepted: true,
        items: [{ productId, quantity: 2 }],
      });
    expect(okTg.status).toBe(201);
    expect(okTg.body.data.referenceNumber).toMatch(/^INQ-/);
  });

  it("blocks unauthenticated access and supports manual Email Composer + redirect confirmation", async () => {
    const unauth = await request(app).get("/api/v1/admin/communications");
    expect(unauth.status).toBe(401);

    // Create an inquiry with email
    const inqRes = await request(app)
      .post("/api/v1/inquiries")
      .send({
        fullName: "Email Buyer",
        countryCode: "DE",
        preferredContactMethod: "EMAIL",
        email: `buyer-${ts}@custom-workshop.de`,
        privacyAccepted: true,
        items: [{ productId, quantity: 1 }],
      });
    expect(inqRes.status).toBe(201);

    const listInq = await adminAgent.get(`/api/v1/admin/inquiries?q=${inqRes.body.data.referenceNumber}`);
    const inquiryId = listInq.body.data.items[0].id as string;

    const csrfRes = await adminAgent.get("/api/v1/auth/csrf");
    const csrf = csrfRes.body.data.csrfToken as string;

    // 1. Send manual email via composer
    const sendRes = await adminAgent
      .post("/api/v1/admin/communications/send-email")
      .set("X-CSRF-Token", csrf)
      .send({
        inquiryId,
        to: `buyer-${ts}@custom-workshop.de`,
        subject: "Quotation Update",
        messageBody: "Please find your STOKES GERMANY spare parts quotation update.",
      });
    expect(sendRes.status).toBe(201);
    expect(sendRes.body.data.log.channel).toBe("EMAIL");

    // 2. Log WhatsApp redirect as pending confirmation, then confirm sent
    const logRes = await adminAgent
      .post("/api/v1/admin/communications")
      .set("X-CSRF-Token", csrf)
      .send({
        inquiryId,
        channel: "WHATSAPP",
        direction: "OUTBOUND",
        recipient: "+491701234567",
        summary: "[PENDING_CONFIRMATION] Redirected to WHATSAPP chat.",
      });
    expect(logRes.status).toBe(201);

    const confirmRes = await adminAgent
      .patch(`/api/v1/admin/communications/${logRes.body.data.id}/confirm`)
      .set("X-CSRF-Token", csrf);
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.summary).toContain("[CONFIRMED_SENT");

    const historyRes = await adminAgent.get(`/api/v1/admin/communications?inquiryId=${inquiryId}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.data.length).toBeGreaterThanOrEqual(2);
  });
});
