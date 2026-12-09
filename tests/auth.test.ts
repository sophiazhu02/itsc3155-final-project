import { describe, it, expect } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";

const testUser = {
  name: "Test User",
  email: "test@example.com",
  password: "password123",
};

describe("Signup", () => {
  it("creates a new user", async () => {
    const response = await request(app)
      .post("/api/users")
      .send(testUser);

    expect(response.status).toBe(201);
    expect(response.body.name).toBe(testUser.name);
    expect(response.body.email).toBe(testUser.email);
    expect(response.body).not.toHaveProperty("password_hash");
  });

  it.each([
    { name: "", email: testUser.email, password: testUser.password },
    { name: testUser.name, email: "", password: testUser.password },
    { name: testUser.name, email: testUser.email },
    { ...testUser, email: "invalid-email" },
    { ...testUser, password: "short" },
  ])("rejects invalid signup data: %j", async (data) => {
    const response = await request(app)
      .post("/api/users")
      .send(data);

    expect(response.status).toBe(400);
  });

  it("rejects duplicate emails regardless of capitalization", async () => {
    await request(app)
      .post("/api/users")
      .send(testUser)
      .expect(201);

    const response = await request(app)
      .post("/api/users")
      .send({
        ...testUser,
        email: testUser.email.toUpperCase(),
      });

    expect(response.status).toBe(409);
  });
});

describe("Login", () => {
  it("logs in with valid credentials", async () => {
    await request(app)
      .post("/api/users")
      .send(testUser)
      .expect(201);

    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: testUser.email,
        password: testUser.password,
      });

    expect(response.status).toBe(200);
    expect(response.body.email).toBe(testUser.email);
    expect(response.body.has_password).toBe(true);
    expect(response.body).not.toHaveProperty("password_hash");
    expect(response.headers["set-cookie"]).toBeDefined();
  });

  it("rejects an incorrect password", async () => {
    await request(app)
      .post("/api/users")
      .send(testUser)
      .expect(201);

    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: testUser.email,
        password: "wrongpassword",
      });

    expect(response.status).toBe(401);
  });

  it("rejects an unknown email", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: "unknown@example.com",
        password: testUser.password,
      });

    expect(response.status).toBe(401);
  });

  it("rejects missing credentials", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({});

    expect(response.status).toBe(400);
  });
});

describe("Sessions", () => {
  it("returns the currently authenticated user", async () => {
    const agent = request.agent(app);

    await agent
      .post("/api/users")
      .send(testUser)
      .expect(201);

    await agent
      .post("/api/auth/login")
      .send(testUser)
      .expect(200);

    const response = await agent.get("/api/auth/me");

    expect(response.status).toBe(200);
    expect(response.body.email).toBe(testUser.email);
    expect(response.body.has_password).toBe(true);
    expect(response.body).not.toHaveProperty("password_hash");
  });

  it("rejects unauthenticated requests", async () => {
    const response = await request(app)
      .get("/api/auth/me");

    expect(response.status).toBe(401);
  });

  it("ends the session after logout", async () => {
    const agent = request.agent(app);

    await agent
      .post("/api/users")
      .send(testUser)
      .expect(201);

    await agent
      .post("/api/auth/login")
      .send(testUser)
      .expect(200);

    await agent
      .get("/api/auth/me")
      .expect(200);

    await agent
      .post("/api/auth/logout")
      .expect(204);

    await agent
      .get("/api/auth/me")
      .expect(401);

    await agent
      .get("/api/applications")
      .expect(401);
  });
});