import { execSync } from "node:child_process";

export const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ||
  "postgresql://postgres:postgres@localhost:5432/job_tracker_test";

export default function setup() {
  execSync("npm run db:migrate", {
    env: {
      ...process.env,
      DATABASE_URL: testDatabaseUrl,
    },
    stdio: "inherit",
  });
}