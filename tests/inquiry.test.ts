import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";

const app = createApp();

describe("STOKES EUROCAT Phase 1A Inquiry Platform API", () => {
  it("strips confidential pricing from public product and search endpoints", async () => {
    const listRes = await request(app).get("/api/v1/products?pageSize=2");
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items.length).toBeGreaterThan(0);
    for (const item of listRes.body.data.items) {
      expect(item).not.toHaveProperty("demoPriceEur");
      expect(item).not.toHaveProperty("stockQuantityDemo");
    }

    const slug = listRes.body.data.items[0].slug;
    const detailRes = await request(app).get(`/api/v1/products/${slug}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data).not.toHaveProperty("demoPriceEur");
    expect(detailRes.body.data).not.toHaveProperty("stockQuantityDemo");

    const suggestRes = await request(app).get("/api/v1/search/suggest?q=STK");
    expect(suggestRes.status).toBe(200);
    if (suggestRes.body.data.length > 0) {
      expect(suggestRes.body.data[0]).not.toHaveProperty("demoPriceEur");
    }
  });

  it("disables public cart quote endpoint with 410 ECOMMERCE_DISABLED", async () => {
    const res = await request(app)
      .post("/api/v1/i18n/quote-cart")
      .send({ items: [{ productId: "prod-stk-shk-1042", quantity: 1 }] });
    expect(res.status).toBe(410);
    expect(res.body.error.code).toBe("ECOMMERCE_DISABLED");
  });

  it("rejects guest inquiry without any contact method", async () => {
    const res = await request(app)
      .post("/api/v1/inquiries")
      .send({
        fullName: "Test User",
        countryCode: "DE",
        customerType: "MECHANIC_WORKSHOP",
        preferredContactMethod: "EMAIL",
        privacyAccepted: true,
        items: [{ productId: "prod-stk-shk-1042", quantity: 2 }],
      });
    expect(res.status).toBe(400);
  });

  it("submits a guest inquiry and generates a unique INQ reference number", async () => {
    const res = await request(app)
      .post("/api/v1/inquiries")
      .send({
        fullName: "Lukas Weber",
        companyName: "Weber Autoteile GmbH",
        countryCode: "DE",
        dialCode: "+49",
        phoneNumber: "1701234567",
        email: "lukas.weber.phase1a@example.com",
        customerType: "MECHANIC_WORKSHOP",
        preferredContactMethod: "WHATSAPP",
        additionalRequirements: "Need 2-piece export quote",
        privacyAccepted: true,
        languageCode: "de",
        items: [{ productId: "prod-stk-shk-1042", quantity: 4 }],
      });

    expect(res.status).toBe(201);
    expect(res.body.data.referenceNumber).toMatch(/^INQ-\d{8}-[A-F0-9]{6}$/);
    expect(res.body.data.status).toBe("NEW");
    expect(res.body.data.itemCount).toBe(1);
  });

  it("protects admin inquiries endpoint from unauthenticated access", async () => {
    const res = await request(app).get("/api/v1/admin/inquiries");
    expect(res.status).toBe(401);
  });

  it("supports Email OTP request and verification for any email provider", async () => {
    const email = `otp-test-${Date.now()}@custom-workshop.de`;
    const reqOtp = await request(app).post("/api/v1/auth/otp/request").send({ email });
    expect(reqOtp.status).toBe(200);
    expect(reqOtp.body.data.sent).toBe(true);
    const devOtp = reqOtp.body.data.devOtp;
    expect(devOtp).toMatch(/^\d{6}$/);

    const badVerify = await request(app)
      .post("/api/v1/auth/otp/verify")
      .send({ email, otp: "000000" });
    expect(badVerify.status).toBe(401);

    const goodVerify = await request(app)
      .post("/api/v1/auth/otp/verify")
      .send({ email, otp: devOtp, countryCode: "DE" });
    expect(goodVerify.status).toBe(200);
    expect(goodVerify.body.data.user.email).toBe(email);
    expect(goodVerify.body.data.user.emailVerified).toBe(true);
  });
});
