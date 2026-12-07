import { db, type PublicUser } from "../database/database.js";

const publicUserColumns = [
  "id",
  "name",
  "email",
  "created_at",
  "updated_at",
] as const;

export interface OAuthProfileInput {
  provider: string;
  providerUserId: string;
  email: string;
  name: string;
}

/**
 * Finds the user linked to an OAuth account, or links/creates a user by
 * verified email inside a single transaction.
 */
export async function findOrCreateOAuthUser(
  profile: OAuthProfileInput,
): Promise<PublicUser> {
  const normalizedEmail = profile.email.trim().toLowerCase();
  const displayName = profile.name.trim() || normalizedEmail.split("@")[0];

  return await db.transaction().execute(async (trx) => {
    const existingLink = await trx
      .selectFrom("oauth_accounts")
      .select(["user_id"])
      .where("provider", "=", profile.provider)
      .where("provider_user_id", "=", profile.providerUserId)
      .executeTakeFirst();

    if (existingLink) {
      return await trx
        .selectFrom("users")
        .select(publicUserColumns)
        .where("id", "=", existingLink.user_id)
        .executeTakeFirstOrThrow();
    }

    let user = await trx
      .selectFrom("users")
      .select(publicUserColumns)
      .where("email", "=", normalizedEmail)
      .executeTakeFirst();

    if (!user) {
      user = await trx
        .insertInto("users")
        .values({
          name: displayName,
          email: normalizedEmail,
          password_hash: null,
        })
        .returning(publicUserColumns)
        .executeTakeFirstOrThrow();
    }

    await trx
      .insertInto("oauth_accounts")
      .values({
        user_id: user.id,
        provider: profile.provider,
        provider_user_id: profile.providerUserId,
      })
      .execute();

    return user;
  });
}
