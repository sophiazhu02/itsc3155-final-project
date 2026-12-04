import {
  db,
  Comment,
  NewComment,
  CommentUpdate,
} from "../database/database.js";

export async function getCommentsByPost(postId: number): Promise<Comment[]> {
  return await db
    .selectFrom("comments")
    .selectAll()
    .where("post_id", "=", postId)
    .orderBy("id", "asc")
    .execute();
}

export async function getCommentById(
  id: number,
): Promise<Comment | undefined> {
  return await db
    .selectFrom("comments")
    .selectAll()
    .where("id", "=", id)
    .executeTakeFirst();
}

// A comment plus its author's name. Only users.name is selected from the join,
// so password_hash and email never leave the database.
export type CommentWithAuthor = Comment & { author_name: string | null };

function selectCommentsWithAuthor() {
  return db
    .selectFrom("comments as c")
    .leftJoin("users as u", "u.id", "c.user_id")
    .selectAll("c")
    .select("u.name as author_name");
}

// Oldest first, so a post's thread reads top to bottom
export async function getCommentsWithAuthorByPost(
  postId: number,
): Promise<CommentWithAuthor[]> {
  return await selectCommentsWithAuthor()
    .where("c.post_id", "=", postId)
    .orderBy("c.created_at", "asc")
    .orderBy("c.id", "asc")
    .execute();
}

export async function getCommentWithAuthorById(
  id: number,
): Promise<CommentWithAuthor | undefined> {
  return await selectCommentsWithAuthor()
    .where("c.id", "=", id)
    .executeTakeFirst();
}

export async function createComment(comment: NewComment): Promise<Comment> {
  return await db
    .insertInto("comments")
    .values(comment)
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function updateComment(
  id: number,
  updates: CommentUpdate,
): Promise<Comment | undefined> {
  return await db
    .updateTable("comments")
    .set({ ...updates, updated_at: new Date() })
    .where("id", "=", id)
    .returningAll()
    .executeTakeFirst();
}

export async function deleteComment(id: number): Promise<boolean> {
  const result = await db
    .deleteFrom("comments")
    .where("id", "=", id)
    .executeTakeFirst();

  return Number(result.numDeletedRows) > 0;
}
