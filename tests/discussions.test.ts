import { describe, it, expect } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import {
  createAuthenticatedUser,
  createTestListing,
  testUser,
} from "./helpers.js";

async function setupPost() {
  const { agent, user } = await createAuthenticatedUser();
  const listing = await createTestListing(agent);

  const response = await agent
    .post("/api/posts")
    .send({
      job_listing_id: listing.id,
      title: "Interview experience",
      content: "The interview included behavioral questions.",
    })
    .expect(201);

  return {
    agent,
    user,
    listing,
    post: response.body,
  };
}

async function setupComment() {
  const context = await setupPost();

  const response = await context.agent
    .post(`/api/posts/${context.post.id}/comments`)
    .send({
      content: "Thank you for sharing your experience.",
    })
    .expect(201);

  return {
    ...context,
    comment: response.body,
  };
}

describe("Discussion posts", () => {
  it("creates a post associated with the correct listing and author", async () => {
    const { user, listing, post } = await setupPost();

    expect(post.user_id).toBe(user.id);
    expect(post.job_listing_id).toBe(listing.id);
    expect(post.author_name).toBe(user.name);
    expect(post.title).toBe("Interview experience");
    expect(post.content).toBe(
      "The interview included behavioral questions."
    );
    expect(post).not.toHaveProperty("password_hash");
    expect(post).not.toHaveProperty("email");
  });

  it("displays only posts belonging to the selected listing", async () => {
    const { agent, listing, post } = await setupPost();

    const secondListing = await agent
      .post("/api/job-listings")
      .send({
        company_name: "Another Company",
        title: "Software Engineer Intern",
      })
      .expect(201);

    await agent
      .post("/api/posts")
      .send({
        job_listing_id: secondListing.body.id,
        title: "Different discussion",
        content: "This belongs to another listing.",
      })
      .expect(201);

    const response = await request(app)
      .get(`/api/posts?job_listing_id=${listing.id}`)
      .expect(200);

    expect(response.body).toHaveLength(1);
    expect(response.body[0].id).toBe(post.id);
  });

  it("allows authors to edit their posts", async () => {
    const { agent, post } = await setupPost();

    await agent
      .patch(`/api/posts/${post.id}`)
      .send({
        title: "Updated interview experience",
        content: "The interview also included technical questions.",
      })
      .expect(200);

    const response = await request(app)
      .get(`/api/posts/${post.id}`)
      .expect(200);

    expect(response.body.title).toBe(
      "Updated interview experience"
    );
    expect(response.body.content).toBe(
      "The interview also included technical questions."
    );
  });

  it("allows authors to delete their posts and removes associated comments", async () => {
    const { agent, post, comment } = await setupComment();

    await agent
      .delete(`/api/posts/${post.id}`)
      .expect(204);

    await request(app)
      .get(`/api/posts/${post.id}`)
      .expect(404);

    await request(app)
      .get(`/api/comments/${comment.id}`)
      .expect(404);
  });

  it("rejects posts with missing or blank required fields", async () => {
    const { agent } = await createAuthenticatedUser();
    const listing = await createTestListing(agent);

    await agent
      .post("/api/posts")
      .send({
        job_listing_id: listing.id,
        title: " ",
        content: "Some content",
      })
      .expect(400);

    await agent
      .post("/api/posts")
      .send({
        job_listing_id: listing.id,
        title: "Interview experience",
        content: "",
      })
      .expect(400);

    await agent
      .post("/api/posts")
      .send({
        title: "Interview experience",
        content: "Some content",
      })
      .expect(400);
  });

  it("rejects posts associated with nonexistent job listings", async () => {
    const { agent } = await createAuthenticatedUser();

    await agent
      .post("/api/posts")
      .send({
        job_listing_id: 99999,
        title: "Interview experience",
        content: "Some content",
      })
      .expect(400);
  });

  it("rejects updates that would make a post empty", async () => {
    const { agent, post } = await setupPost();

    await agent
      .patch(`/api/posts/${post.id}`)
      .send({ title: " " })
      .expect(400);

    await agent
      .patch(`/api/posts/${post.id}`)
      .send({ content: "" })
      .expect(400);

    const response = await request(app)
      .get(`/api/posts/${post.id}`)
      .expect(200);

    expect(response.body.title).toBe(post.title);
    expect(response.body.content).toBe(post.content);
  });

  it("prevents unauthenticated users from creating or modifying posts", async () => {
    const { listing, post } = await setupPost();

    await request(app)
      .post("/api/posts")
      .send({
        job_listing_id: listing.id,
        title: "Unauthorized post",
        content: "Unauthorized content",
      })
      .expect(401);

    await request(app)
      .patch(`/api/posts/${post.id}`)
      .send({ title: "Unauthorized update" })
      .expect(401);

    await request(app)
      .delete(`/api/posts/${post.id}`)
      .expect(401);
  });

  it("prevents users from editing or deleting another user's post", async () => {
    const { post } = await setupPost();

    const { agent: secondAgent } = await createAuthenticatedUser({
      ...testUser,
      email: "second@example.com",
    });

    await secondAgent
      .patch(`/api/posts/${post.id}`)
      .send({ title: "Unauthorized update" })
      .expect(403);

    await secondAgent
      .delete(`/api/posts/${post.id}`)
      .expect(403);

    const response = await request(app)
      .get(`/api/posts/${post.id}`)
      .expect(200);

    expect(response.body.title).toBe(post.title);
  });

  it("uses the authenticated user rather than a supplied author ID", async () => {
    const { listing, user } = await setupPost();

    const second = await createAuthenticatedUser({
      ...testUser,
      email: "second@example.com",
    });

    const response = await second.agent
      .post("/api/posts")
      .send({
        job_listing_id: listing.id,
        user_id: user.id,
        title: "New discussion",
        content: "Some content",
      })
      .expect(201);

    expect(response.body.user_id).toBe(second.user.id);
  });
});

describe("Discussion comments", () => {
  it("allows users to comment on another user's post", async () => {
    const { post } = await setupPost();

    const second = await createAuthenticatedUser({
      ...testUser,
      name: "Second User",
      email: "second@example.com",
    });

    const response = await second.agent
      .post(`/api/posts/${post.id}/comments`)
      .send({
        content: "How long was the interview?",
      })
      .expect(201);

    expect(response.body.post_id).toBe(post.id);
    expect(response.body.user_id).toBe(second.user.id);
    expect(response.body.author_name).toBe("Second User");
    expect(response.body.content).toBe(
      "How long was the interview?"
    );
  });

  it("retrieves comments belonging to a post", async () => {
    const { post, comment } = await setupComment();

    const response = await request(app)
      .get(`/api/posts/${post.id}/comments`)
      .expect(200);

    expect(response.body).toHaveLength(1);
    expect(response.body[0].id).toBe(comment.id);
    expect(response.body[0].content).toBe(comment.content);
    expect(response.body[0]).not.toHaveProperty("email");
    expect(response.body[0]).not.toHaveProperty("password_hash");
  });

  it("allows authors to edit their comments", async () => {
    const { agent, comment } = await setupComment();

    await agent
      .patch(`/api/comments/${comment.id}`)
      .send({ content: "Updated comment" })
      .expect(200);

    const response = await request(app)
      .get(`/api/comments/${comment.id}`)
      .expect(200);

    expect(response.body.content).toBe("Updated comment");
  });

  it("allows authors to delete their comments without deleting the post", async () => {
    const { agent, post, comment } = await setupComment();

    await agent
      .delete(`/api/comments/${comment.id}`)
      .expect(204);

    await request(app)
      .get(`/api/comments/${comment.id}`)
      .expect(404);

    await request(app)
      .get(`/api/posts/${post.id}`)
      .expect(200);

    const response = await request(app)
      .get(`/api/posts/${post.id}/comments`)
      .expect(200);

    expect(response.body).toHaveLength(0);
  });

  it("rejects empty comments and empty comment updates", async () => {
    const { agent, post, comment } = await setupComment();

    await agent
      .post(`/api/posts/${post.id}/comments`)
      .send({ content: " " })
      .expect(400);

    await agent
      .patch(`/api/comments/${comment.id}`)
      .send({ content: "" })
      .expect(400);

    const response = await request(app)
      .get(`/api/comments/${comment.id}`)
      .expect(200);

    expect(response.body.content).toBe(comment.content);
  });

  it("prevents unauthenticated users from creating or modifying comments", async () => {
    const { post, comment } = await setupComment();

    await request(app)
      .post(`/api/posts/${post.id}/comments`)
      .send({ content: "Unauthorized comment" })
      .expect(401);

    await request(app)
      .patch(`/api/comments/${comment.id}`)
      .send({ content: "Unauthorized update" })
      .expect(401);

    await request(app)
      .delete(`/api/comments/${comment.id}`)
      .expect(401);
  });

  it("prevents users from editing or deleting another user's comment", async () => {
    const { comment } = await setupComment();

    const { agent: secondAgent } = await createAuthenticatedUser({
      ...testUser,
      email: "second@example.com",
    });

    await secondAgent
      .patch(`/api/comments/${comment.id}`)
      .send({ content: "Unauthorized update" })
      .expect(403);

    await secondAgent
      .delete(`/api/comments/${comment.id}`)
      .expect(403);

    const response = await request(app)
      .get(`/api/comments/${comment.id}`)
      .expect(200);

    expect(response.body.content).toBe(comment.content);
  });

  it("uses the authenticated user rather than a supplied comment author ID", async () => {
    const { post, user } = await setupPost();

    const second = await createAuthenticatedUser({
      ...testUser,
      email: "second@example.com",
    });

    const response = await second.agent
      .post(`/api/posts/${post.id}/comments`)
      .send({
        user_id: user.id,
        content: "New comment",
      })
      .expect(201);

    expect(response.body.user_id).toBe(second.user.id);
  });
});

describe("Discussions after account deletion", () => {
  it("preserves listings, posts and comments while removing their author association", async () => {
    const { agent, listing, post, comment } = await setupComment();

    await agent
      .delete("/api/users/me")
      .send({ password: testUser.password })
      .expect(204);

    const listingResponse = await request(app)
      .get(`/api/job-listings/${listing.id}`)
      .expect(200);

    expect(listingResponse.body.created_by).toBeNull();

    const posts = await request(app)
      .get(`/api/posts?job_listing_id=${listing.id}`)
      .expect(200);

    expect(posts.body).toHaveLength(1);
    expect(posts.body[0].user_id).toBeNull();
    expect(posts.body[0].author_name).toBe("Deleted user");
    expect(posts.body[0].content).toBe(post.content);

    const comments = await request(app)
      .get(`/api/posts/${post.id}/comments`)
      .expect(200);

    expect(comments.body).toHaveLength(1);
    expect(comments.body[0].user_id).toBeNull();
    expect(comments.body[0].author_name).toBe("Deleted user");
    expect(comments.body[0].content).toBe(comment.content);

    const { agent: secondAgent } = await createAuthenticatedUser({
      ...testUser,
      email: "second@example.com",
    });

    await secondAgent
      .patch(`/api/posts/${post.id}`)
      .send({ title: "Unauthorized update" })
      .expect(403);

    await secondAgent
      .patch(`/api/comments/${comment.id}`)
      .send({ content: "Unauthorized update" })
      .expect(403);
  });
});