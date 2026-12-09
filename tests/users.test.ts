import { describe, it, expect } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import {
  createAuthenticatedUser,
  testUser,
} from "./helpers.js";

describe("Account updates", () => {
  it("updates the current user's name and email", async () => {
    const { agent, user } = await createAuthenticatedUser();

    const response = await agent
      .patch("/api/users/me")
      .send({
        name: "Updated Name",
        email: "updated@example.com",
      });

    expect(response.status).toBe(200);
    expect(response.body.id).toBe(user.id);
    expect(response.body.name).toBe("Updated Name");
    expect(response.body.email).toBe("updated@example.com");
    expect(response.body.has_password).toBe(true);
    expect(response.body).not.toHaveProperty("password_hash");

    const current = await agent
      .get("/api/auth/me")
      .expect(200);

    expect(current.body.name).toBe("Updated Name");
    expect(current.body.email).toBe("updated@example.com");
  });

  it.each([
    {},
    { name: " " },
    { email: "" },
    { email: "invalid-email" },
    {
      password: "short",
      current_password: testUser.password,
    },
    { password: "newpassword123" },
    {
      password: "newpassword123",
      current_password: "incorrectpassword",
    },
  ])("rejects invalid account updates: %j", async (data) => {
    const { agent } = await createAuthenticatedUser();

    const response = await agent
      .patch("/api/users/me")
      .send(data);

    expect(response.status).toBe(400);
  });

  it("rejects an email belonging to another user", async () => {
    const { agent } = await createAuthenticatedUser();

    await createAuthenticatedUser({
      name: "Second User",
      email: "second@example.com",
      password: "password123",
    });

    const response = await agent
      .patch("/api/users/me")
      .send({
        email: "SECOND@example.com",
      });

    expect(response.status).toBe(409);
  });

  it("rejects unauthenticated account updates", async () => {
    await request(app)
      .patch("/api/users/me")
      .send({ name: "Updated Name" })
      .expect(401);
  });

  it("changes the password using the current password", async () => {
    const { agent } = await createAuthenticatedUser();

    await agent
      .patch("/api/users/me")
      .send({
        current_password: testUser.password,
        password: "newpassword123",
      })
      .expect(200);

    await agent
      .post("/api/auth/logout")
      .expect(204);

    await agent
      .post("/api/auth/login")
      .send({
        email: testUser.email,
        password: testUser.password,
      })
      .expect(401);

    await agent
      .post("/api/auth/login")
      .send({
        email: testUser.email,
        password: "newpassword123",
      })
      .expect(200);
  });
});

describe("Account deletion", () => {
  it("requires a password to delete a password-based account", async () => {
    const { agent } = await createAuthenticatedUser();

    const response = await agent
      .delete("/api/users/me")
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.error).toBe(
      "Enter your password to delete your account."
    );

    await agent.get("/api/auth/me").expect(200);
  });

  it("rejects an incorrect password without deleting the account", async () => {
    const { agent } = await createAuthenticatedUser();

    const response = await agent
      .delete("/api/users/me")
      .send({ password: "wrongpassword" });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Password is incorrect.");

    await agent.get("/api/auth/me").expect(200);
  });

  it("deletes the account and ends the session", async () => {
    const { agent, user } = await createAuthenticatedUser();

    await agent
      .delete("/api/users/me")
      .send({ password: testUser.password })
      .expect(204);

    await agent.get("/api/auth/me").expect(401);

    await request(app)
      .get(`/api/users/${user.id}`)
      .expect(404);

    await request(app)
      .post("/api/auth/login")
      .send({
        email: testUser.email,
        password: testUser.password,
      })
      .expect(401);
  });

  it("rejects existing sessions after the account is deleted", async () => {
    const { agent } = await createAuthenticatedUser();
    const secondSession = request.agent(app);

    await secondSession
      .post("/api/auth/login")
      .send({
        email: testUser.email,
        password: testUser.password,
      })
      .expect(200);

    await secondSession
      .get("/api/applications")
      .expect(200);

    await agent
      .delete("/api/users/me")
      .send({ password: testUser.password })
      .expect(204);

    await secondSession
      .get("/api/applications")
      .expect(401);

    await secondSession
      .get("/api/auth/me")
      .expect(401);
  });

  it("rejects unauthenticated account deletion", async () => {
    await request(app)
      .delete("/api/users/me")
      .send({ password: testUser.password })
      .expect(401);
  });
});