import crypto from "node:crypto";
import { Router, type Request } from "express";
import bcrypt from "bcryptjs";
import { getUserAuthByEmail, getSelfUserById } from "../dal/users.js";
import { findOrCreateOAuthUser } from "../dal/oauthAccounts.js";
import { endSession, getRequestUserId } from "../middleware/currentUser.js";
import { HttpError } from "../middleware/errors.js";

export const authRouter = Router();

const DEFAULT_GITHUB_REDIRECT_URI =
  "http://localhost:5173/api/auth/github/callback";

function clientRedirectUrl(path: string): string {
  const origin = process.env.CLIENT_URL?.replace(/\/+$/, "") ?? "";
  return `${origin}${path}`;
}

function getGitHubConfig() {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  const redirectUri =
    process.env.GITHUB_REDIRECT_URI || DEFAULT_GITHUB_REDIRECT_URI;

  if (!clientId || !clientSecret) {
    throw new HttpError(500, "GitHub OAuth is not configured on the server");
  }

  return { clientId, clientSecret, redirectUri };
}

function saveSession(req: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.save((err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

function establishUserSession(req: Request, userId: number): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.regenerate((regenErr) => {
      if (regenErr) {
        reject(regenErr);
        return;
      }
      req.session.userId = userId;
      req.session.save((saveErr) => {
        if (saveErr) reject(saveErr);
        else resolve();
      });
    });
  });
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// GET /api/auth/me
authRouter.get("/me", async (req, res) => {
  const userId = getRequestUserId(req);
  if (userId === null) {
    throw new HttpError(401, "Not authenticated");
  }

  // A session can outlive its user (account deleted in another browser)
  const user = await getSelfUserById(userId);
  if (!user) {
    req.session.userId = undefined;
    throw new HttpError(401, "Not authenticated");
  }

  res.status(200).json(user);
});

// POST /api/auth/login
authRouter.post("/login", async (req, res) => {
  const { email, password } = req.body ?? {};

  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    !password
  ) {
    throw new HttpError(400, "email and password are required");
  }

  const user = await getUserAuthByEmail(email.trim().toLowerCase());
  if (!user || !user.password_hash) {
    throw new HttpError(401, "Invalid email or password");
  }

  const validPassword = await bcrypt.compare(password, user.password_hash);
  if (!validPassword) {
    throw new HttpError(401, "Invalid email or password");
  }

  await establishUserSession(req, user.id);

  const { password_hash: _, ...publicUser } = user;
  res.status(200).json({ ...publicUser, has_password: true });
});

// POST /api/auth/logout
authRouter.post("/logout", async (req, res) => {
  await endSession(req, res);
  res.status(204).send();
});

// GET /api/auth/github
authRouter.get("/github", async (req, res) => {
  const { clientId, redirectUri } = getGitHubConfig();
  const state = crypto.randomBytes(32).toString("hex");

  req.session.oauthState = state;
  await saveSession(req);

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: "read:user user:email",
    state,
  });

  res.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`);
});

interface GitHubTokenResponse {
  access_token?: string;
  error?: string;
}

interface GitHubUser {
  id: number;
  login: string;
  name: string | null;
  email: string | null;
}

interface GitHubEmail {
  email: string;
  primary: boolean;
  verified: boolean;
}

async function exchangeGitHubCode(code: string): Promise<string> {
  const { clientId, clientSecret, redirectUri } = getGitHubConfig();

  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri,
    }),
  });

  if (!tokenRes.ok) {
    throw new HttpError(502, "Failed to exchange GitHub authorization code");
  }

  const tokenData = (await tokenRes.json()) as GitHubTokenResponse;
  if (!tokenData.access_token) {
    throw new HttpError(502, "GitHub did not return an access token");
  }

  return tokenData.access_token;
}

async function fetchGitHubProfile(accessToken: string): Promise<{
  id: string;
  name: string;
  email: string | null;
}> {
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "CareerSquare-App",
  };

  const [userRes, emailsRes] = await Promise.all([
    fetch("https://api.github.com/user", { headers }),
    fetch("https://api.github.com/user/emails", { headers }),
  ]);

  if (!userRes.ok) {
    throw new HttpError(502, "Failed to fetch GitHub user profile");
  }

  const ghUser = (await userRes.json()) as GitHubUser;
  let verifiedEmail: string | null = null;

  if (emailsRes.ok) {
    const emails = (await emailsRes.json()) as GitHubEmail[];
    const primary = emails.find((e) => e.primary && e.verified);
    const anyVerified = emails.find((e) => e.verified);
    verifiedEmail = primary?.email ?? anyVerified?.email ?? null;
  }

  return {
    id: String(ghUser.id),
    name: ghUser.name || ghUser.login,
    email: verifiedEmail,
  };
}

// GET /api/auth/github/callback
authRouter.get("/github/callback", async (req, res) => {
  if (req.query.error) {
    res.redirect(clientRedirectUrl("/login?error=github_cancelled"));
    return;
  }

  const code = typeof req.query.code === "string" ? req.query.code : "";
  const state = typeof req.query.state === "string" ? req.query.state : "";
  const expectedState = req.session.oauthState;
  req.session.oauthState = undefined;

  if (!code || !state || !expectedState || !safeEqualStrings(state, expectedState)) {
    await saveSession(req);
    res.redirect(clientRedirectUrl("/login?error=github_state_mismatch"));
    return;
  }

  try {
    const accessToken = await exchangeGitHubCode(code);
    const profile = await fetchGitHubProfile(accessToken);

    if (!profile.email) {
      res.redirect(clientRedirectUrl("/login?error=github_email_required"));
      return;
    }

    const user = await findOrCreateOAuthUser({
      provider: "github",
      providerUserId: profile.id,
      email: profile.email,
      name: profile.name,
    });

    await establishUserSession(req, user.id);
    res.redirect(clientRedirectUrl("/jobs"));
  } catch (err) {
    if (err instanceof HttpError && err.status === 409) {
      res.redirect(
        clientRedirectUrl("/login?error=github_email_taken")
      );
      return;
    }

    console.error("GitHub OAuth callback failed:", err);
    res.redirect(clientRedirectUrl("/login?error=github_failed"));
  }
});
