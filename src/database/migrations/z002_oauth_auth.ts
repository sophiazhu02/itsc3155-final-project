import { Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // OAuth-only users sign in with GitHub and don't have a local password.
  await db.schema
    .alterTable("users")
    .alterColumn("password_hash", (col) => col.dropNotNull())
    .execute();

  await db.schema
    .createTable("oauth_accounts")
    .addColumn("id", "integer", (col) =>
      col.generatedAlwaysAsIdentity().primaryKey(),
    )
    .addColumn("user_id", "integer", (col) =>
      col.notNull().references("users.id").onDelete("cascade"),
    )
    .addColumn("provider", "text", (col) => col.notNull())
    .addColumn("provider_user_id", "text", (col) => col.notNull())
    .addColumn("created_at", "timestamptz", (col) =>
      col.notNull().defaultTo(sql`now()`),
    )
    .addUniqueConstraint("oauth_accounts_provider_user_unique", [
      "provider",
      "provider_user_id",
    ])
    .execute();

  await db.schema
    .createIndex("oauth_accounts_user_id_idx")
    .on("oauth_accounts")
    .column("user_id")
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("oauth_accounts").execute();
  await db.schema
    .alterTable("users")
    .alterColumn("password_hash", (col) => col.setNotNull())
    .execute();
}
