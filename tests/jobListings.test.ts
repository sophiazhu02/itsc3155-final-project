import { describe, it, expect } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import {
  createAuthenticatedUser,
  createTestListing,
  testUser,
} from "./helpers.js";

describe("Job listing CRUD", () => {
  it("creates a job listing with a company", async () => {
    const { agent, user } = await createAuthenticatedUser();
    const listing = await createTestListing(agent);

    expect(listing.title).toBe("Data Analyst Intern");
    expect(listing.company_name).toBe("Test Company");
    expect(listing.created_by).toBe(user.id);
    expect(listing.post_count).toBe(0);
  });

  it("allows unauthenticated users to browse listings", async () => {
    const { agent } = await createAuthenticatedUser();
    const listing = await createTestListing(agent);

    const response = await request(app)
      .get("/api/job-listings")
      .expect(200);

    expect(response.body).toHaveLength(1);
    expect(response.body[0].id).toBe(listing.id);
  });

  it("allows unauthenticated users to view a specific listing", async () => {
    const { agent } = await createAuthenticatedUser();
    const listing = await createTestListing(agent);

    const response = await request(app)
      .get(`/api/job-listings/${listing.id}`)
      .expect(200);

    expect(response.body.title).toBe(listing.title);
    expect(response.body.company_name).toBe("Test Company");
  });

  it("reuses an existing company when creating another listing", async () => {
    const { agent } = await createAuthenticatedUser();
    const listing = await createTestListing(agent);

    const response = await agent
      .post("/api/job-listings")
      .send({
        company_name: "Test Company",
        title: "Software Engineer Intern",
      })
      .expect(201);

    expect(response.body.company_id).toBe(listing.company_id);
  });

  it("updates a job listing", async () => {
    const { agent } = await createAuthenticatedUser();
    const listing = await createTestListing(agent);

    await agent
      .patch(`/api/job-listings/${listing.id}`)
      .send({ title: "Senior Data Analyst" })
      .expect(200);

    const response = await request(app)
      .get(`/api/job-listings/${listing.id}`)
      .expect(200);

    expect(response.body.title).toBe("Senior Data Analyst");
  });

  it("deletes a job listing", async () => {
    const { agent } = await createAuthenticatedUser();
    const listing = await createTestListing(agent);

    await agent
      .delete(`/api/job-listings/${listing.id}`)
      .expect(204);

    await request(app)
      .get(`/api/job-listings/${listing.id}`)
      .expect(404);
  });
});

describe("Job listing validation", () => {
  it.each([
    { company_name: "Test Company" },
    { company_name: "Test Company", title: " " },
    { title: "Data Analyst Intern" },
    {
      company_name: "Test Company",
      title: "Data Analyst Intern",
      url: "invalid-url",
    },
    {
      company_name: "Test Company",
      title: "Data Analyst Intern",
      url: "ftp://example.com/job",
    },
  ])("rejects invalid listing data: %j", async (data) => {
    const { agent } = await createAuthenticatedUser();

    await agent
      .post("/api/job-listings")
      .send(data)
      .expect(400);
  });

  it("rejects duplicate job listing URLs", async () => {
    const { agent } = await createAuthenticatedUser();

    const listing = {
      company_name: "Test Company",
      title: "Data Analyst Intern",
      url: "https://example.com/jobs/123",
    };

    await agent
      .post("/api/job-listings")
      .send(listing)
      .expect(201);

    await agent
      .post("/api/job-listings")
      .send({
        ...listing,
        url: "http://example.com/jobs/123/",
      })
      .expect(409);
  });

  it("rejects an empty update", async () => {
    const { agent } = await createAuthenticatedUser();
    const listing = await createTestListing(agent);

    await agent
      .patch(`/api/job-listings/${listing.id}`)
      .send({})
      .expect(400);
  });

  it("returns 404 for a nonexistent listing", async () => {
    await request(app)
      .get("/api/job-listings/99999")
      .expect(404);
  });
});

describe("Job listing authorization", () => {
  it("prevents unauthenticated users from creating listings", async () => {
    await request(app)
      .post("/api/job-listings")
      .send({
        company_name: "Test Company",
        title: "Data Analyst Intern",
      })
      .expect(401);
  });

  it("prevents unauthenticated users from modifying or deleting listings", async () => {
    const { agent } = await createAuthenticatedUser();
    const listing = await createTestListing(agent);

    await request(app)
      .patch(`/api/job-listings/${listing.id}`)
      .send({ title: "Changed Title" })
      .expect(401);

    await request(app)
      .delete(`/api/job-listings/${listing.id}`)
      .expect(401);
  });

  it("prevents users from modifying another user's listing", async () => {
    const { agent } = await createAuthenticatedUser();
    const listing = await createTestListing(agent);

    const { agent: secondAgent } = await createAuthenticatedUser({
      ...testUser,
      email: "second@example.com",
    });

    await secondAgent
      .patch(`/api/job-listings/${listing.id}`)
      .send({ title: "Changed Title" })
      .expect(403);

    const response = await request(app)
      .get(`/api/job-listings/${listing.id}`)
      .expect(200);

    expect(response.body.title).toBe(listing.title);
  });

  it("prevents users from deleting another user's listing", async () => {
    const { agent } = await createAuthenticatedUser();
    const listing = await createTestListing(agent);

    const { agent: secondAgent } = await createAuthenticatedUser({
      ...testUser,
      email: "second@example.com",
    });

    await secondAgent
      .delete(`/api/job-listings/${listing.id}`)
      .expect(403);

    await request(app)
      .get(`/api/job-listings/${listing.id}`)
      .expect(200);
  });
});