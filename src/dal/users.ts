import { sql } from "kysely";
import {
  db,
  User,
  NewUser,
  UserUpdate,
  PublicUser,
} from "../database/database.js";
import { removeResumeFiles } from "../storage/resumeStorage.js";

// Everything except password_hash
const publicColumns = [
  "id",
  "name",
  "email",
  "created_at",
  "updated_at",
] as const;

// The logged-in user's own view: public columns plus whether a password is set
export type SelfUser = PublicUser & { has_password: boolean };
const hasPassword = sql<boolean>`password_hash is not null`.as("has_password");
const selfColumns = [...publicColumns, hasPassword] as const;

export const DELETED_USER_NAME = "Deleted user";

// author_name for posts/comments joined to users; NULL author → "Deleted user"
export function authorName(usersAlias: string) {
  return sql<string>`coalesce(${sql.ref(`${usersAlias}.name`)}, ${DELETED_USER_NAME})`.as(
    "author_name",
  );
}

export async function getAllUsers(): Promise<PublicUser[]> {
  return await db
    .selectFrom("users")
    .select(publicColumns)
    .orderBy("id", "asc")
    .execute();
}

export async function getUserById(id: number): Promise<PublicUser | undefined> {
  return await db
    .selectFrom("users")
    .select(publicColumns)
    .where("id", "=", id)
    .executeTakeFirst();
}

export async function getSelfUserById(
  id: number,
): Promise<SelfUser | undefined> {
  return await db
    .selectFrom("users")
    .select(selfColumns)
    .where("id", "=", id)
    .executeTakeFirst();
}

// Returns password_hash, so never send it to a client
export async function getUserAuthById(id: number): Promise<User | undefined> {
  return await db
    .selectFrom("users")
    .selectAll()
    .where("id", "=", id)
    .executeTakeFirst();
}

export async function getUserByEmail(
  email: string,
): Promise<PublicUser | undefined> {
  return await db
    .selectFrom("users")
    .select(publicColumns)
    .where("email", "=", email)
    .executeTakeFirst();
}

// For login only: this one returns password_hash, so never send it to a client
export async function getUserAuthByEmail(
  email: string,
): Promise<User | undefined> {
  return await db
    .selectFrom("users")
    .selectAll()
    .where("email", "=", email)
    .executeTakeFirst();
}

export async function createUser(user: NewUser): Promise<SelfUser> {
  return await db
    .insertInto("users")
    .values(user)
    .returning(selfColumns)
    .executeTakeFirstOrThrow();
}

export async function updateUser(
  id: number,
  updates: UserUpdate,
): Promise<SelfUser | undefined> {
  return await db
    .updateTable("users")
    .set({ ...updates, updated_at: new Date() })
    .where("id", "=", id)
    .returning(selfColumns)
    .executeTakeFirst();
}

export async function deleteUser(id: number): Promise<boolean> {
  const result = await db
    .deleteFrom("users")
    .where("id", "=", id)
    .executeTakeFirst();

  return Number(result.numDeletedRows) > 0;
}
// Deletes the account and its private data. Job listings are kept with no
// creator; posts and comments are kept with no author ("Deleted user").
// updated_at is left alone so anonymized content doesn't show as edited.
// Resume files are removed after the commit; a storage failure is only logged.
export async function deleteUserAccount(id: number): Promise<boolean> {
  const resumes = await db
    .selectFrom("resumes")
    .select("storage_key")
    .where("user_id", "=", id)
    .execute();
  const storageKeys = resumes.map((resume) => resume.storage_key);

  const deleted = await db.transaction().execute(async (trx) => {
    await trx
      .updateTable("job_listings")
      .set({ created_by: null })
      .where("created_by", "=", id)
      .execute();
    await trx
      .updateTable("posts")
      .set({ user_id: null })
      .where("user_id", "=", id)
      .execute();
    await trx
      .updateTable("comments")
      .set({ user_id: null })
      .where("user_id", "=", id)
      .execute();
    // application_events are ON DELETE CASCADE
    await trx.deleteFrom("applications").where("user_id", "=", id).execute();
    await trx.deleteFrom("resumes").where("user_id", "=", id).execute();
    await trx.deleteFrom("oauth_accounts").where("user_id", "=", id).execute();

    const result = await trx
      .deleteFrom("users")
      .where("id", "=", id)
      .executeTakeFirst();
    return Number(result.numDeletedRows) > 0;
  });

  if (deleted && storageKeys.length > 0) {
    try {
      await removeResumeFiles(storageKeys);
    } catch (err) {
      console.error(
        `Resume files left in storage for deleted user ${id}:`,
        storageKeys,
        err instanceof Error ? err.message : err,
      );
    }
  }

  return deleted;
}
