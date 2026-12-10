import { describe, it, expect, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { disconnectDatabase, getPrisma } from "../src/config/database.js";
import { sha256 } from "../src/utils/crypto.js";

const app = createApp();
const testEmail = `auth-test-${Date.now()}@stokes-eurocat.test`;
const otherEmail = `other-test-${Date.now()}@stokes-eurocat.test`;

describe("STOKES EUROCAT Phase 3.1 Complete Authentication & Account API", () => {
  afterAll(async () => {
    const prisma = getPrisma();
    await prisma.user.deleteMany({ where: { email: { in: [testEmail, otherEmail] } } });
    await disconnectDatabase();
  });

  it("rejects public registration attempting to set role", async () => {
    const res = await request(app).post("/api/v1/auth/register").send({
      firstName: "Evil",
      lastName: "Admin",
      email: testEmail,
      password: "StrongPassword123!",
      confirmPassword: "StrongPassword123!",
      termsAccepted: true,
      roleCode: "SUPER_ADMIN",
    });
    expect(res.status).toBe(400);
  });

  it("registers a new customer with CUSTOMER role, terms, country, and HttpOnly cookie", async () => {
    const res = await request(app).post("/api/v1/auth/register").send({
      firstName: "Hans",
      lastName: "Weber",
      companyName: "Weber Autohaus GmbH",
      email: testEmail,
      password: "StrongPassword123!",
      confirmPassword: "StrongPassword123!",
      countryCode: "DE",
      phone: "+49 211 5550100",
      customerType: "DEALER_RETAILER",
      termsAccepted: true,
      marketingOptIn: false,
    });
    expect(res.status).toBe(201);
    expect(res.body.data.user.email).toBe(testEmail);
    expect(res.body.data.user.roleCode).toBe("CUSTOMER");
    expect(res.body.data.user.customerType).toBe("DEALER_RETAILER");
    expect(res.body.data.user.emailVerified).toBe(false);
    expect(res.headers["set-cookie"]).toBeDefined();

    // Verify email using dev token
    const token = res.body.data.devVerificationToken;
    expect(token).toBeTruthy();
    const verifyRes = await request(app).post("/api/v1/auth/verify-email").send({ token });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.verified).toBe(true);

    // Reused verification token must be rejected
    const reuseRes = await request(app).post("/api/v1/auth/verify-email").send({ token });
    expect(reuseRes.status).toBe(400);
  });

  it("prevents duplicate customer registration with 409", async () => {
    const res = await request(app).post("/api/v1/auth/register").send({
      firstName: "Hans",
      lastName: "Weber",
      email: testEmail,
      password: "StrongPassword123!",
      confirmPassword: "StrongPassword123!",
      termsAccepted: true,
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("EMAIL_ALREADY_EXISTS");
  });

  it("rejects failed login with invalid password", async () => {
    const res = await request(app).post("/api/v1/auth/login").send({
      email: testEmail,
      password: "WrongPassword!",
    });
    expect(res.status).toBe(401);
  });

  it("logs in with Remember Me, checks /me, rotates session, enforces RBAC, and logs out all", async () => {
    const agent = request.agent(app);
    const loginRes = await agent.post("/api/v1/auth/login").send({
      email: testEmail,
      password: "StrongPassword123!",
      rememberMe: true,
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.emailVerified).toBe(true);

    const meRes = await agent.get("/api/v1/auth/me");
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe(testEmail);

    const sessionsRes = await agent.get("/api/v1/auth/sessions");
    expect(sessionsRes.status).toBe(200);
    expect(sessionsRes.body.data.length).toBeGreaterThanOrEqual(1);

    // CUSTOMER cannot access admin routes or permissions
    const adminRes = await agent.get("/api/v1/auth/admin-check");
    expect(adminRes.status).toBe(403);
    const permRes = await agent.get("/api/v1/auth/admin-products-check");
    expect(permRes.status).toBe(403);

    // Rotate session
    const refreshRes = await agent.post("/api/v1/auth/refresh");
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.rotated).toBe(true);

    // Logout all devices
    const logoutAllRes = await agent.post("/api/v1/auth/logout-all");
    expect(logoutAllRes.status).toBe(200);
    expect(logoutAllRes.body.data.loggedOutAll).toBe(true);

    const meAfterLogout = await agent.get("/api/v1/auth/me");
    expect(meAfterLogout.body.data.user).toBeNull();
  });

  it("rejects unauthenticated access to protected routes with 401", async () => {
    const res = await request(app).get("/api/v1/auth/admin-check");
    expect(res.status).toBe(401);
    const profRes = await request(app).get("/api/v1/account/profile");
    expect(profRes.status).toBe(401);
  });

  it("handles expired session gracefully", async () => {
    const prisma = getPrisma();
    const user = await prisma.user.findUniqueOrThrow({ where: { email: testEmail } });
    const expiredRaw = "expired-test-token-1234567890abcdef";
    await prisma.session.create({
      data: {
        userId: user.id,
        tokenHash: sha256(expiredRaw),
        expiresAt: new Date(Date.now() - 60_000),
      },
    });
    const res = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", [`stokes_session=${expiredRaw}`]);
    expect(res.status).toBe(200);
    expect(res.body.data.user).toBeNull();
  });

  it("supports forgot-password, reset-password, and change-password", async () => {
    const forgotRes = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: testEmail });
    expect(forgotRes.status).toBe(200);
    const resetToken = forgotRes.body.data.devResetToken;
    expect(resetToken).toBeTruthy();

    const resetRes = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({
        token: resetToken,
        password: "NewStrongPassword456!",
        confirmPassword: "NewStrongPassword456!",
      });
    expect(resetRes.status).toBe(200);

    // Reused reset token must fail
    const reuseReset = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({ token: resetToken, password: "AnotherPassword789!" });
    expect(reuseReset.status).toBe(400);

    const agent = request.agent(app);
    const loginRes = await agent.post("/api/v1/auth/login").send({
      email: testEmail,
      password: "NewStrongPassword456!",
    });
    expect(loginRes.status).toBe(200);

    const changeRes = await agent.post("/api/v1/auth/change-password").send({
      currentPassword: "NewStrongPassword456!",
      newPassword: "FinalPassword789!",
      confirmPassword: "FinalPassword789!",
    });
    expect(changeRes.status).toBe(200);
  });

  it("supports profile update, saved addresses CRUD with IDOR protection, and My Garage", async () => {
    const agent1 = request.agent(app);
    await agent1.post("/api/v1/auth/login").send({
      email: testEmail,
      password: "FinalPassword789!",
    });

    // Update profile
    const patchProf = await agent1.patch("/api/v1/account/profile").send({
      phone: "+49 211 999888",
      notifyPromotions: true,
    });
    expect(patchProf.status).toBe(200);
    expect(patchProf.body.data.phone).toBe("+49 211 999888");
    expect(patchProf.body.data.notifyPromotions).toBe(true);

    // Create Address
    const createAddr = await agent1.post("/api/v1/account/addresses").send({
      label: "Main Workshop",
      addressType: "BOTH",
      recipientName: "Hans Weber",
      company: "Weber Autohaus GmbH",
      street: "Berliner Allee 42",
      apartmentNumber: "Suite 3",
      city: "Düsseldorf",
      stateProvince: "NRW",
      postalCode: "40212",
      countryCode: "DE",
      phone: "+49 211 999888",
      isDefaultShipping: true,
      isDefaultBilling: true,
    });
    expect(createAddr.status).toBe(201);
    const addressId = createAddr.body.data.id;

    // Register second user and verify IDOR protection on address
    const agent2 = request.agent(app);
    await agent2.post("/api/v1/auth/register").send({
      firstName: "Other",
      lastName: "User",
      email: otherEmail,
      password: "OtherPassword123!",
      confirmPassword: "OtherPassword123!",
      termsAccepted: true,
    });
    const idorDelete = await agent2.delete(`/api/v1/account/addresses/${addressId}`);
    expect(idorDelete.status).toBe(404);

    // Delete own address
    const delAddr = await agent1.delete(`/api/v1/account/addresses/${addressId}`);
    expect(delAddr.status).toBe(200);

    // Add vehicle from master DB to My Garage
    const prisma = getPrisma();
    const variant = await prisma.vehicleVariant.findFirstOrThrow();
    const addVeh = await agent1.post("/api/v1/account/garage").send({
      vehicleVariantId: variant.id,
      nickname: "Daily BMW",
      isDefault: true,
    });
    expect(addVeh.status).toBe(201);
    expect(addVeh.body.data.nickname).toBe("Daily BMW");

    const delVeh = await agent1.delete(`/api/v1/account/garage/${addVeh.body.data.id}`);
    expect(delVeh.status).toBe(200);
  });

  it("initiates Google OIDC flow with state, nonce, and PKCE S256", async () => {
    const res = await request(app).get("/api/v1/auth/google");
    expect(res.status).toBe(302);
    const location = res.headers.location;
    expect(location).toContain("https://accounts.google.com/o/oauth2/v2/auth");
    expect(location).toContain("code_challenge_method=S256");
    expect(location).toContain("state=");
    expect(location).toContain("nonce=");
  });
});
