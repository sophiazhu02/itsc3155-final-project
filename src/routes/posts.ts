import { Router } from "express";
import {
  getAllPosts,
  getPostById,
  getPostsByUser,
  getPostsWithAuthorByJobListing,
  getPostWithAuthorById,
  createPost,
  updatePost,
  deletePost,
} from "../dal/posts.js";
import {
  getCommentsWithAuthorByPost,
  getCommentWithAuthorById,
  createComment,
} from "../dal/comments.js";
import { getJobListingById } from "../dal/jobListings.js";
import {
  isPgError,
  PG_FOREIGN_KEY_VIOLATION,
} from "../database/pgErrors.js";
import { HttpError } from "../middleware/errors.js";
import { assertOwner, getRequestUserId } from "../middleware/currentUser.js";

export const postsRouter = Router();

function validateId(raw: string, label = "Post"): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    throw new HttpError(404, `${label} not found`);
  }
  return id;
}

// GET /api/posts?user_id=&job_listing_id=
postsRouter.get("/", async (req, res) => {
  if (req.query.user_id) {
    const userId = Number(req.query.user_id);
    if (!Number.isInteger(userId) || userId < 1) {
      throw new HttpError(400, "Invalid user_id");
    }
    const posts = await getPostsByUser(userId);
    return res.status(200).json(posts);
  }

  if (req.query.job_listing_id) {
    const jobListingId = Number(req.query.job_listing_id);
    if (!Number.isInteger(jobListingId) || jobListingId < 1) {
      throw new HttpError(400, "Invalid job_listing_id");
    }
    const posts = await getPostsWithAuthorByJobListing(jobListingId);
    return res.status(200).json(posts);
  }

  const posts = await getAllPosts();
  res.status(200).json(posts);
});

// GET /api/posts/:id
postsRouter.get("/:id", async (req, res) => {
  const id = validateId(req.params.id);
  const post = await getPostById(id);
  if (!post) throw new HttpError(404, "Post not found");
  res.status(200).json(post);
});

// POST /api/posts
// Every post belongs to a job listing. Returns the post with author_name.
postsRouter.post("/", async (req, res) => {
  const { job_listing_id, title, content } = req.body ?? {};

  const userId = getRequestUserId(req);
  if (userId === null) throw new HttpError(400, "user_id is required");

  if (job_listing_id === undefined || job_listing_id === null || job_listing_id === "") {
    throw new HttpError(400, "job_listing_id is required");
  }
  const jobListingId = Number(job_listing_id);
  const listing =
    Number.isInteger(jobListingId) && jobListingId >= 1 && jobListingId <= 2147483647
      ? await getJobListingById(jobListingId)
      : undefined;
  if (!listing) throw new HttpError(400, "Job listing not found");

  if (typeof title !== "string" || !title.trim()) {
    throw new HttpError(400, "title is required");
  }
  if (typeof content !== "string" || !content.trim()) {
    throw new HttpError(400, "content is required");
  }

  let created;
  try {
    created = await createPost({
      user_id: userId,
      job_listing_id: listing.id,
      title: title.trim(),
      content: content.trim(),
    });
  } catch (err) {
    // The listing was checked above, so this is an unknown user_id
    if (isPgError(err, PG_FOREIGN_KEY_VIOLATION)) {
      throw new HttpError(400, "user_id does not match a user");
    }
    throw err;
  }

  const post = await getPostWithAuthorById(created.id);
  res.status(201).json(post);
});

// Title/content in a PATCH body: undefined means "leave it alone",
// anything else must be non-blank text
function optionalNonEmptyText(value: unknown, field: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string") throw new HttpError(400, `${field} must be text`);
  const trimmed = value.trim();
  if (!trimmed) throw new HttpError(400, `${field} cannot be empty`);
  return trimmed;
}

// PATCH /api/posts/:id
// Returns the post with author_name, same shape as POST.
postsRouter.patch("/:id", async (req, res) => {
  const id = validateId(req.params.id);
  const existing = await getPostById(id);
  if (!existing) throw new HttpError(404, "Post not found");
  assertOwner(req, existing.user_id);

  const { title, content } = req.body ?? {};
  const updates: { title?: string; content?: string } = {};
  const newTitle = optionalNonEmptyText(title, "title");
  const newContent = optionalNonEmptyText(content, "content");
  if (newTitle !== undefined) updates.title = newTitle;
  if (newContent !== undefined) updates.content = newContent;

  if (Object.keys(updates).length === 0) {
    throw new HttpError(400, "No valid fields to update");
  }

  const updated = await updatePost(id, updates);
  if (!updated) throw new HttpError(404, "Post not found");

  const post = await getPostWithAuthorById(id);
  res.status(200).json(post);
});

// DELETE /api/posts/:id
// comments.post_id is ON DELETE CASCADE, so a post's comments go with it.
postsRouter.delete("/:id", async (req, res) => {
  const id = validateId(req.params.id);
  const existing = await getPostById(id);
  if (!existing) throw new HttpError(404, "Post not found");
  assertOwner(req, existing.user_id);

  const deleted = await deletePost(id);
  if (!deleted) throw new HttpError(404, "Post not found");
  res.status(204).send();
});

// ── Comments (nested under posts) ─────────────────────────────────────────────

// GET /api/posts/:id/comments
// Oldest first, each with author_name.
postsRouter.get("/:id/comments", async (req, res) => {
  const id = validateId(req.params.id);
  const post = await getPostById(id);
  if (!post) throw new HttpError(404, "Post not found");
  const comments = await getCommentsWithAuthorByPost(id);
  res.status(200).json(comments);
});

// POST /api/posts/:id/comments
// Returns the comment with author_name.
postsRouter.post("/:id/comments", async (req, res) => {
  const postId = validateId(req.params.id);
  const post = await getPostById(postId);
  if (!post) throw new HttpError(404, "Post not found");

  const userId = getRequestUserId(req);
  if (userId === null) throw new HttpError(400, "user_id is required");

  const { content } = req.body ?? {};
  if (typeof content !== "string" || !content.trim()) {
    throw new HttpError(400, "content is required");
  }

  let created;
  try {
    created = await createComment({
      post_id: postId,
      user_id: userId,
      content: content.trim(),
    });
  } catch (err) {
    // The post was checked above, so this is an unknown user_id
    if (isPgError(err, PG_FOREIGN_KEY_VIOLATION)) {
      throw new HttpError(400, "user_id does not match a user");
    }
    throw err;
  }

  const comment = await getCommentWithAuthorById(created.id);
  res.status(201).json(comment);
});
