import { beforeAll, beforeEach, afterAll } from "vitest";
import { sql } from "kysely";
import { db } from "../src/database/database.js";

beforeAll(async () => {
  const result = await sql<{ name: string }>`
    SELECT current_database() AS name
  `.execute(db);

  if (result.rows[0]?.name !== "job_tracker_test") {
    throw new Error("Tests must use the job_tracker_test database.");
  }
});

beforeEach(async () => {
  await sql`
    TRUNCATE TABLE
      comments,
      posts,
      application_events,
      applications,
      resumes,
      job_listings,
      companies,
      oauth_accounts,
      users
    RESTART IDENTITY
  `.execute(db);
});

afterAll(async () => {
  await db.destroy();
});