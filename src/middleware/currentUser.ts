import type { Request } from "express";
import { HttpError } from "./errors.js";

// Until login/sessions exist, the client sends user_id in the request body.
// TODO: once sessions land, read only req.session.userId and drop the
// req.body fallback. Routes call these helpers, so only this file changes.
type RequestWithSession = Request & { session?: { userId?: unknown } };

// Returns the id of the user making the request, or null if none was given
export function getRequestUserId(req: Request): number | null {
  const sessionUserId = (req as RequestWithSession).session?.userId;
  const raw = sessionUserId ?? req.body?.user_id;
  if (raw === undefined || raw === null) return null;

  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    throw new HttpError(400, "Invalid user_id");
  }
  return id;
}

// Placeholder for ownership checks. Routes call it before editing or
// deleting something a user owns.
// TODO: compare ownerId with the logged-in user and throw HttpError(403)
// when they don't match. It allows everything until auth is wired up.
export function assertOwner(_req: Request, _ownerId: number | null): void {}
