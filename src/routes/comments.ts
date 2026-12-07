import { Router } from "express";
import {
  getCommentById,
  getCommentWithAuthorById,
  updateComment,
  deleteComment,
} from "../dal/comments.js";
import { HttpError } from "../middleware/errors.js";
import { assertOwner } from "../middleware/currentUser.js";

export const commentsRouter = Router();

function validateId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    throw new HttpError(404, "Comment not found");
  }
  return id;
}

// GET /api/comments/:id
commentsRouter.get("/:id", async (req, res) => {
  const id = validateId(req.params.id);
  const comment = await getCommentById(id);
  if (!comment) throw new HttpError(404, "Comment not found");
  res.status(200).json(comment);
});

// PATCH /api/comments/:id
// Returns the comment with author_name, same shape as POST /api/posts/:id/comments.
commentsRouter.patch("/:id", async (req, res) => {
  const id = validateId(req.params.id);
  const existing = await getCommentById(id);
  if (!existing) throw new HttpError(404, "Comment not found");
  assertOwner(req, existing.user_id);

  const { content } = req.body ?? {};
  if (content === undefined) throw new HttpError(400, "content is required");
  if (typeof content !== "string") throw new HttpError(400, "content must be text");
  if (!content.trim()) throw new HttpError(400, "content cannot be empty");

  const updated = await updateComment(id, { content: content.trim() });
  if (!updated) throw new HttpError(404, "Comment not found");

  const comment = await getCommentWithAuthorById(id);
  res.status(200).json(comment);
});

// DELETE /api/comments/:id
commentsRouter.delete("/:id", async (req, res) => {
  const id = validateId(req.params.id);
  const existing = await getCommentById(id);
  if (!existing) throw new HttpError(404, "Comment not found");
  assertOwner(req, existing.user_id);

  const deleted = await deleteComment(id);
  if (!deleted) throw new HttpError(404, "Comment not found");
  res.status(204).send();
});
