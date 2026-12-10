import { describe, it, expect, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { disconnectDatabase } from "../src/config/database.js";

const app = createApp();

describe("STOKES EUROCAT Catalog REST API", () => {
  afterAll(async () => {
    await disconnectDatabase();
  });

  it("GET /api/v1/health returns ok and connected database", async () => {
    const res = await request(app).get("/api/v1/health");
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("ok");
    expect(res.body.data.database).toBe("connected");
  });

  it("GET /api/v1/categories returns 10 seeded categories", async () => {
    const res = await request(app).get("/api/v1/categories");
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(10);
    expect(res.body.meta.source).toBe("api");
  });

  it("GET /api/v1/products returns paginated demo products", async () => {
    const res = await request(app).get("/api/v1/products?page=1&pageSize=6");
    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(16);
    expect(res.body.data.items.length).toBe(6);
    expect(res.body.data.items[0].isDemo).toBe(true);
  });

  it("GET /api/v1/search/oem finds product by OEM number", async () => {
    const res = await request(app).get("/api/v1/search/oem?q=31316851345");
    expect(res.status).toBe(200);
    expect(res.body.data.total).toBeGreaterThanOrEqual(1);
    expect(res.body.data.items[0].stokesPartNumber).toBe("STK-SHK-1042");
  });

  it("GET /api/v1/search/part-number finds product by STOKES part number", async () => {
    const res = await request(app).get("/api/v1/search/part-number?q=STK-AIR-2018");
    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(1);
    expect(res.body.data.items[0].slug).toBe("stokes-airmatic-front-air-strut-mercedes-w212");
  });

  it("GET /api/v1/vehicles/makes returns 12 makes", async () => {
    const res = await request(app).get("/api/v1/vehicles/makes");
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(12);
  });

  it("GET /api/v1/vehicles/models?make=BMW returns BMW models", async () => {
    const res = await request(app).get("/api/v1/vehicles/models?make=BMW");
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(10);
  });

  it("GET /api/v1/compatibility/check verifies BMW 3 (F30) 2015 compatibility", async () => {
    const res = await request(app).get(
      "/api/v1/compatibility/check?partNumber=STK-SHK-1042&make=BMW&model=3%20(F30)&year=2015",
    );
    expect(res.status).toBe(200);
    expect(res.body.data.compatible).toBe(true);
  });
});
