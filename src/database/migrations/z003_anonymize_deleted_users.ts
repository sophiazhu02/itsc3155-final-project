import { Kysely } from "kysely";

// Deleting an account keeps its posts and comments with a NULL author
// ("Deleted user"). job_listings.created_by has been nullable since z001.
export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("posts")
    .alterColumn("user_id", (col) => col.dropNotNull())
    .execute();

  await db.schema
    .alterTable("comments")
    .alterColumn("user_id", (col) => col.dropNotNull())
    .execute();
}

// Fails if any anonymized posts or comments (user_id IS NULL) exist.
export async function down(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("comments")
    .alterColumn("user_id", (col) => col.setNotNull())
    .execute();

  await db.schema
    .alterTable("posts")
    .alterColumn("user_id", (col) => col.setNotNull())
    .execute();
}
