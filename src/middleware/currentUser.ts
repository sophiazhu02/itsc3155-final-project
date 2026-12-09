import type { Request, Response, RequestHandler } from "express";
import { getUserById } from "../dal/users.js";
import "express-session";
import { HttpError } from "./errors.js";

declare module "express-session" {
  interface SessionData {
    userId?: number;
    oauthState?: string;
  }
}

/**
 * Returns the authenticated user's ID from the session, or null if logged out.
 */
export function getRequestUserId(req: Request): number | null {
  const raw = req.session?.userId;
  if (raw === undefined || raw === null) return null;

  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    return null;
  }
  return id;
}

/**
 * Returns the authenticated user's ID or throws 401 when not logged in.
 */
export function requireAuth(req: Request): number {
  const userId = getRequestUserId(req);
  if (userId === null) {
    throw new HttpError(401, "Authentication required");
  }
  return userId;
}

/**
 * Ensures the signed-in user owns the target resource, throwing 401/403 otherwise.
 */
export function assertOwner(req: Request, ownerId: number | null): void {
  const userId = requireAuth(req);
  if (ownerId === null || userId !== ownerId) {
    throw new HttpError(403, "Forbidden");
  }
}

/**
 * Destroys the session and clears its cookie (logout and account deletion).
 */
export function endSession(req: Request, res: Response): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.destroy((err) => {
      if (err) {
        reject(err);
        return;
      }
      res.clearCookie("connect.sid");
      resolve();
    });
  });
}

export const validateSessionUser: RequestHandler = async (
  req,
  _res,
  next
) => {
  const userId = getRequestUserId(req);

  if (userId !== null) {
    const user = await getUserById(userId);

    if (!user) {
      delete req.session.userId;
    }
  }

  next();
};