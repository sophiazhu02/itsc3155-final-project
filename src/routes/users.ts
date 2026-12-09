import { Router } from "express";
import {
  getAllUsers,
  getUserById,
  getUserByEmail,
  getUserAuthById,
  createUser,
  updateUser,
  deleteUserAccount,
} from "../dal/users.js";
import type { UserUpdate } from "../database/database.js";
import { isPgError, PG_UNIQUE_VIOLATION } from "../database/pgErrors.js";
import { HttpError } from "../middleware/errors.js";
import { endSession, requireAuth } from "../middleware/currentUser.js";
import bcrypt from "bcryptjs";

export const usersRouter = Router();

// ── Field rules shared by signup and account updates ──────────────────────────

const BCRYPT_COST = 10;
const MIN_PASSWORD_LENGTH = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function checkEmailFormat(email: string): void {
  if (!EMAIL_PATTERN.test(email)) {
    throw new HttpError(400, "email must be a valid email address");
  }
}

function checkPasswordLength(password: string): void {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new HttpError(
      400,
      `password must be at least ${MIN_PASSWORD_LENGTH} characters`,
    );
  }
}

function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

// ── Routes ────────────────────────────────────────────────────────────────────

usersRouter.get("/", async (_req, res) => {
  const users = await getAllUsers();
  res.status(200).json(users);
});

usersRouter.get("/:id", async (req, res) => {
  const id = Number(req.params.id);

  // 2147483647 is the max value of a Postgres integer column
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    throw new HttpError(404, "User not found");
  }

  const user = await getUserById(id);

  if (!user) {
    throw new HttpError(404, "User not found");
  }

  res.status(200).json(user);
});

usersRouter.post("/", async (req, res) => {
  const { name, email, password } = req.body ?? {};

  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof password !== "string" ||
    !name.trim() ||
    !email.trim()
  ) {
    throw new HttpError(400, "name, email, and password are required");
  }

  const normalizedEmail = normalizeEmail(email);
  checkEmailFormat(normalizedEmail);
  checkPasswordLength(password);

  const passwordHash = await hashPassword(password);

  try {
    const user = await createUser({
      name: name.trim(),
      email: normalizedEmail,
      password_hash: passwordHash,
    });
    res.status(201).json(user);
  } catch (err) {
    if (isPgError(err, PG_UNIQUE_VIOLATION)) {
      throw new HttpError(409, "email already exists");
    }
    throw err;
  }
});

// PATCH /api/users/me
// Body (all optional, at least one of name/email/password):
// { name, email, password, current_password }. current_password is required
// to change the password. Returns the user with has_password.
usersRouter.patch("/me", async (req, res) => {
  const userId = requireAuth(req);
  const { name, email, password, current_password } = req.body ?? {};

  if (name === undefined && email === undefined && password === undefined) {
    throw new HttpError(400, "Provide a name, email, or password to update");
  }

  const updates: UserUpdate = {};

  if (name !== undefined) {
    if (typeof name !== "string" || !name.trim()) {
      throw new HttpError(400, "name cannot be empty");
    }
    updates.name = name.trim();
  }

  if (email !== undefined) {
    if (typeof email !== "string" || !email.trim()) {
      throw new HttpError(400, "email cannot be empty");
    }
    updates.email = normalizeEmail(email);
    checkEmailFormat(updates.email);
  }

  const existing = await getUserAuthById(userId);
  if (!existing) throw new HttpError(401, "Authentication required");

  if (password !== undefined) {
    if (typeof password !== "string") {
      throw new HttpError(400, "password must be text");
    }
    if (existing.password_hash === null) {
      throw new HttpError(
        400,
        "This account signs in with GitHub and has no password to change.",
      );
    }
    if (typeof current_password !== "string" || !current_password) {
      throw new HttpError(400, "current_password is required to change your password");
    }
    checkPasswordLength(password);

    // 400, not 401: the user is still logged in
    const valid = await bcrypt.compare(current_password, existing.password_hash);
    if (!valid) throw new HttpError(400, "Current password is incorrect.");

    updates.password_hash = await hashPassword(password);
  }

  if (updates.email !== undefined && updates.email !== existing.email) {
    const owner = await getUserByEmail(updates.email);
    if (owner && owner.id !== userId) {
      throw new HttpError(409, "email already exists");
    }
  }

  let user;
  try {
    user = await updateUser(userId, updates);
  } catch (err) {
    // Another account took the email between the check above and the update
    if (isPgError(err, PG_UNIQUE_VIOLATION)) {
      throw new HttpError(409, "email already exists");
    }
    throw err;
  }
  if (!user) throw new HttpError(401, "Authentication required");

  res.status(200).json(user);
});

// DELETE /api/users/me
// Deletes the account, its applications, resumes (rows and files) and GitHub
// link. Job listings stay; posts and comments stay as "Deleted user". Logs out.
// Body: { password }, required unless the account is GitHub-only.
usersRouter.delete("/me", async (req, res) => {
  const userId = requireAuth(req);

  const existing = await getUserAuthById(userId);
  if (!existing) {
    await endSession(req, res);
    throw new HttpError(401, "Authentication required");
  }

  if (existing.password_hash !== null) {
    const { password } = req.body ?? {};
    if (typeof password !== "string" || !password) {
      throw new HttpError(400, "Enter your password to delete your account.");
    }
    // 400, not 401: the user is still logged in
    const valid = await bcrypt.compare(password, existing.password_hash);
    if (!valid) throw new HttpError(400, "Password is incorrect.");
  }

  const deleted = await deleteUserAccount(userId);

  await endSession(req, res);

  if (!deleted) throw new HttpError(401, "Authentication required");
  res.status(204).send();
});
