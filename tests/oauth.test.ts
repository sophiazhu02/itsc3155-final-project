import { describe, it, expect } from "vitest";
import { findOrCreateOAuthUser } from "../src/dal/oauthAccounts.js";
import { db } from "../src/database/database.js";
import {
  createAuthenticatedUser,
  testUser,
} from "./helpers.js";

const profile = {
  provider: "github",
  providerUserId: "123456",
  email: "github@example.com",
  name: "GitHub User",
};

describe("GitHub OAuth account linking", () => {
  it("creates an account for a new GitHub user", async () => {
    const user = await findOrCreateOAuthUser(profile);

    expect(user.email).toBe(profile.email);
    expect(user.name).toBe(profile.name);
    expect(user).not.toHaveProperty("password_hash");

    const storedUser = await db
      .selectFrom("users")
      .selectAll()
      .where("id", "=", user.id)
      .executeTakeFirstOrThrow();

    expect(storedUser.password_hash).toBeNull();

    const account = await db
      .selectFrom("oauth_accounts")
      .selectAll()
      .where("user_id", "=", user.id)
      .executeTakeFirstOrThrow();

    expect(account.provider).toBe("github");
    expect(account.provider_user_id).toBe(profile.providerUserId);
  });

  it("returns the existing account for a returning GitHub user", async () => {
    const first = await findOrCreateOAuthUser(profile);
    const second = await findOrCreateOAuthUser(profile);

    expect(second.id).toBe(first.id);

    const users = await db
      .selectFrom("users")
      .selectAll()
      .execute();

    expect(users).toHaveLength(1);
  });

  it("rejects automatic linking to an existing password-based account", async () => {
    const { agent, user } = await createAuthenticatedUser();

    await expect(
      findOrCreateOAuthUser({
        ...profile,
        email: testUser.email.toUpperCase(),
      })
    ).rejects.toMatchObject({
      status: 409,
    });

    const accounts = await db
      .selectFrom("oauth_accounts")
      .selectAll()
      .execute();

    expect(accounts).toHaveLength(0);

    const response = await agent
      .get("/api/auth/me")
      .expect(200);

    expect(response.body.id).toBe(user.id);
    expect(response.body.has_password).toBe(true);
  });
});