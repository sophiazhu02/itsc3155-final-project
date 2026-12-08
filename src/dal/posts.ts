import {
  db,
  Post,
  NewPost,
  PostUpdate,
} from "../database/database.js";
import { authorName } from "./users.js";

export async function getAllPosts(): Promise<Post[]> {
  return await db
    .selectFrom("posts")
    .selectAll()
    .orderBy("id", "asc")
    .execute();
}

export async function getPostById(id: number): Promise<Post | undefined> {
  return await db
    .selectFrom("posts")
    .selectAll()
    .where("id", "=", id)
    .executeTakeFirst();
}

export async function getPostsByUser(userId: number): Promise<Post[]> {
  return await db
    .selectFrom("posts")
    .selectAll()
    .where("user_id", "=", userId)
    .orderBy("id", "asc")
    .execute();
}

export async function getPostsByJobListing(
  jobListingId: number,
): Promise<Post[]> {
  return await db
    .selectFrom("posts")
    .selectAll()
    .where("job_listing_id", "=", jobListingId)
    .orderBy("id", "asc")
    .execute();
}

// A post plus its author's name ("Deleted user" if the author is gone). Only
// users.name is read from the join,
// so password_hash and email never leave the database.
export type PostWithAuthor = Post & { author_name: string };

function selectPostsWithAuthor() {
  return db
    .selectFrom("posts as p")
    .leftJoin("users as u", "u.id", "p.user_id")
    .selectAll("p")
    .select(authorName("u"));
}

// Newest first, for a listing's discussion board
export async function getPostsWithAuthorByJobListing(
  jobListingId: number,
): Promise<PostWithAuthor[]> {
  return await selectPostsWithAuthor()
    .where("p.job_listing_id", "=", jobListingId)
    .orderBy("p.created_at", "desc")
    .orderBy("p.id", "desc")
    .execute();
}

export async function getPostWithAuthorById(
  id: number,
): Promise<PostWithAuthor | undefined> {
  return await selectPostsWithAuthor()
    .where("p.id", "=", id)
    .executeTakeFirst();
}

export async function createPost(post: NewPost): Promise<Post> {
  return await db
    .insertInto("posts")
    .values(post)
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function updatePost(
  id: number,
  updates: PostUpdate,
): Promise<Post | undefined> {
  return await db
    .updateTable("posts")
    .set({ ...updates, updated_at: new Date() })
    .where("id", "=", id)
    .returningAll()
    .executeTakeFirst();
}

export async function deletePost(id: number): Promise<boolean> {
  const result = await db
    .deleteFrom("posts")
    .where("id", "=", id)
    .executeTakeFirst();

  return Number(result.numDeletedRows) > 0;
}
