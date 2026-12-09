import { describe, it, expect } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import {
  createAuthenticatedUser,
  createTestListing,
  testUser,
} from "./helpers.js";

async function setupApplication() {
  const { agent, user } = await createAuthenticatedUser();
  const listing = await createTestListing(agent);

  const response = await agent
    .post("/api/applications")
    .send({
      job_listing_id: listing.id,
      status: "Applied",
      applied_at: "2026-12-01",
      notes: "Submitted through company website",
    })
    .expect(201);

  return {
    agent,
    user,
    listing,
    application: response.body,
  };
}

describe("Application CRUD", () => {
  it("creates an application for the authenticated user", async () => {
    const { user, listing, application } = await setupApplication();

    expect(application.user_id).toBe(user.id);
    expect(application.job_listing_id).toBe(listing.id);
    expect(application.status).toBe("Applied");
    expect(application.notes).toBe(
      "Submitted through company website"
    );
    expect(application.resume_id).toBeNull();
  });

  it("retrieves an application by ID", async () => {
    const { agent, application } = await setupApplication();

    const response = await agent
      .get(`/api/applications/${application.id}`)
      .expect(200);

    expect(response.body.id).toBe(application.id);
    expect(response.body.notes).toBe(application.notes);
  });

  it("lists the user's applications", async () => {
    const { agent, application } = await setupApplication();

    const response = await agent
      .get("/api/applications")
      .expect(200);

    expect(response.body).toHaveLength(1);
    expect(response.body[0].id).toBe(application.id);
  });

  it("updates application status and notes", async () => {
    const { agent, application } = await setupApplication();

    await agent
      .patch(`/api/applications/${application.id}`)
      .send({
        status: "Interviewing",
        notes: "Interview scheduled for next week",
      })
      .expect(200);

    const response = await agent
      .get(`/api/applications/${application.id}`)
      .expect(200);

    expect(response.body.status).toBe("Interviewing");
    expect(response.body.notes).toBe(
      "Interview scheduled for next week"
    );
  });

  it("preserves notes when updating only the status", async () => {
    const { agent, application } = await setupApplication();

    const response = await agent
      .patch(`/api/applications/${application.id}`)
      .send({ status: "Interviewing" })
      .expect(200);

    expect(response.body.status).toBe("Interviewing");
    expect(response.body.notes).toBe(application.notes);
  });

  it("allows existing notes to be cleared", async () => {
    const { agent, application } = await setupApplication();

    const response = await agent
      .patch(`/api/applications/${application.id}`)
      .send({ notes: null })
      .expect(200);

    expect(response.body.notes).toBeNull();
  });

  it("deletes an application", async () => {
    const { agent, application } = await setupApplication();

    await agent
      .delete(`/api/applications/${application.id}`)
      .expect(204);

    await agent
      .get(`/api/applications/${application.id}`)
      .expect(404);

    const response = await agent
      .get("/api/applications")
      .expect(200);

    expect(response.body).toHaveLength(0);
  });
});

describe("Application validation", () => {
  it("requires a job listing ID", async () => {
    const { agent } = await createAuthenticatedUser();

    await agent
      .post("/api/applications")
      .send({ status: "Applied" })
      .expect(400);
  });

  it("requires an application status", async () => {
    const { agent } = await createAuthenticatedUser();
    const listing = await createTestListing(agent);

    await agent
      .post("/api/applications")
      .send({ job_listing_id: listing.id })
      .expect(400);
  });

  it("rejects an empty update", async () => {
    const { agent, application } = await setupApplication();

    await agent
      .patch(`/api/applications/${application.id}`)
      .send({})
      .expect(400);
  });

  it("returns 404 for a nonexistent application", async () => {
    const { agent } = await createAuthenticatedUser();

    await agent
      .get("/api/applications/99999")
      .expect(404);
  });

    it("rejects unsupported statuses when creating applications", async () => {
    const { agent } = await createAuthenticatedUser();
    const listing = await createTestListing(agent);

    await agent
        .post("/api/applications")
        .send({
        job_listing_id: listing.id,
        status: "Invalid Status",
        })
        .expect(400);

    const response = await agent
        .get("/api/applications")
        .expect(200);

    expect(response.body).toHaveLength(0);
    });

    it.each(["Invalid Status", "", " ", null, 123])(
    "rejects invalid status updates: %j",
    async (status) => {
        const { agent, application } = await setupApplication();

        await agent
        .patch(`/api/applications/${application.id}`)
        .send({ status })
        .expect(400);

        const response = await agent
        .get(`/api/applications/${application.id}`)
        .expect(200);

        expect(response.body.status).toBe("Applied");
    }
    );
});

describe("Application authorization", () => {
  it("only lists applications belonging to the current user", async () => {
    const { agent, listing, application } = await setupApplication();

    const { agent: secondAgent } = await createAuthenticatedUser({
      ...testUser,
      email: "second@example.com",
    });

    const secondApplication = await secondAgent
      .post("/api/applications")
      .send({
        job_listing_id: listing.id,
        status: "Applied",
        notes: "Private notes",
      })
      .expect(201);

    const firstList = await agent
      .get("/api/applications")
      .expect(200);

    const secondList = await secondAgent
      .get("/api/applications")
      .expect(200);

    expect(firstList.body).toHaveLength(1);
    expect(firstList.body[0].id).toBe(application.id);

    expect(secondList.body).toHaveLength(1);
    expect(secondList.body[0].id).toBe(
      secondApplication.body.id
    );
  });

  it("prevents users from accessing another user's application", async () => {
    const { application } = await setupApplication();

    const { agent: secondAgent } = await createAuthenticatedUser({
      ...testUser,
      email: "second@example.com",
    });

    await secondAgent
      .get(`/api/applications/${application.id}`)
      .expect(403);
  });

  it("prevents users from modifying another user's application", async () => {
    const { agent, application } = await setupApplication();

    const { agent: secondAgent } = await createAuthenticatedUser({
      ...testUser,
      email: "second@example.com",
    });

    await secondAgent
      .patch(`/api/applications/${application.id}`)
      .send({ status: "Rejected" })
      .expect(403);

    const response = await agent
      .get(`/api/applications/${application.id}`)
      .expect(200);

    expect(response.body.status).toBe("Applied");
  });

  it("prevents users from deleting another user's application", async () => {
    const { agent, application } = await setupApplication();

    const { agent: secondAgent } = await createAuthenticatedUser({
      ...testUser,
      email: "second@example.com",
    });

    await secondAgent
      .delete(`/api/applications/${application.id}`)
      .expect(403);

    await agent
      .get(`/api/applications/${application.id}`)
      .expect(200);
  });

  it("rejects unauthenticated application requests", async () => {
    const { listing, application } = await setupApplication();

    await request(app)
      .get("/api/applications")
      .expect(401);

    await request(app)
      .get(`/api/applications/${application.id}`)
      .expect(401);

    await request(app)
      .post("/api/applications")
      .send({
        job_listing_id: listing.id,
        status: "Applied",
      })
      .expect(401);

    await request(app)
      .patch(`/api/applications/${application.id}`)
      .send({ status: "Rejected" })
      .expect(401);

    await request(app)
      .delete(`/api/applications/${application.id}`)
      .expect(401);
  });
});

describe("Application event authorization", () => {
  it("prevents deleting another user's event through an owned application", async () => {
    const { agent, listing, application } = await setupApplication();

    const { agent: secondAgent } = await createAuthenticatedUser({
      ...testUser,
      email: "second@example.com",
    });

    const secondApplication = await secondAgent
      .post("/api/applications")
      .send({
        job_listing_id: listing.id,
        status: "Applied",
      })
      .expect(201);

    const event = await secondAgent
      .post(`/api/applications/${secondApplication.body.id}/events`)
      .send({
        event_type: "Interview",
        occurred_at: "2026-12-05T10:00:00Z",
        notes: "Scheduled interview",
      })
      .expect(201);

    const response = await agent
      .delete(`/api/applications/${application.id}/events/${event.body.id}`);

    expect(response.status).toBe(404);

    const events = await secondAgent
      .get(`/api/applications/${secondApplication.body.id}/events`)
      .expect(200);

    expect(events.body).toHaveLength(1);
    expect(events.body[0].id).toBe(event.body.id);
  });
    it("allows users to delete events belonging to their own applications", async () => {
    const { agent, application } = await setupApplication();

    const event = await agent
        .post(`/api/applications/${application.id}/events`)
        .send({
        event_type: "Interview",
        occurred_at: "2026-12-05T10:00:00Z",
        })
        .expect(201);

    await agent
        .delete(`/api/applications/${application.id}/events/${event.body.id}`)
        .expect(204);

    const response = await agent
        .get(`/api/applications/${application.id}/events`)
        .expect(200);

    expect(response.body).toHaveLength(0);
    });
});