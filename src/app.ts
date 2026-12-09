import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "dotenv/config";
import express from "express";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { pool } from "./database/database.js";
import { healthRouter } from "./routes/health.js";
import { authRouter } from "./routes/auth.js";
import { usersRouter } from "./routes/users.js";
import { companiesRouter } from "./routes/companies.js";
import { jobListingsRouter } from "./routes/jobListings.js";
import { applicationsRouter } from "./routes/applications.js";
import { resumesRouter } from "./routes/resumes.js";
import { postsRouter } from "./routes/posts.js";
import { commentsRouter } from "./routes/comments.js";
import { errorHandler, notFound } from "./middleware/errors.js";
import { validateSessionUser } from "./middleware/currentUser.js";

export const app = express();

// Trust reverse-proxy headers (e.g., Render) so secure session cookies work behind TLS termination
app.set("trust proxy", 1);

const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret) {
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be set in production");
  }
  console.warn("SESSION_SECRET is missing from .env; using insecure dev fallback");
}

// Parse JSON request bodies into req.body
app.use(express.json());

// Cookie-backed sessions stored in Postgres (sameSite: "lax" allows the GitHub OAuth redirect back)
const PgStore = connectPgSimple(session);
app.use(
  session({
    store: new PgStore({
      pool,
      createTableIfMissing: true,
    }),
    secret: sessionSecret || "dev-only-insecure-session-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  }),
);

// API routes
app.use("/api", validateSessionUser);
app.use("/api/health", healthRouter);
app.use("/api/auth", authRouter);
app.use("/api/users", usersRouter);           // Role 4 | Done
app.use("/api/companies", companiesRouter);
app.use("/api/job-listings", jobListingsRouter);
app.use("/api/applications", applicationsRouter);
app.use("/api/resumes", resumesRouter);
app.use("/api/posts", postsRouter);
app.use("/api/comments", commentsRouter);

// Serve the built React frontend when client/dist exists (e.g., production on Render)
const clientDistDir = fileURLToPath(new URL("../client/dist", import.meta.url));
const clientIndexHtml = path.join(clientDistDir, "index.html");

if (fs.existsSync(clientIndexHtml)) {
  app.use(express.static(clientDistDir));

  // SPA fallback for React Router routes while keeping /api/* 404s as JSON
  app.use((req, res, next) => {
    if (
      (req.method === "GET" || req.method === "HEAD") &&
      req.path !== "/api" &&
      !req.path.startsWith("/api/")
    ) {
      res.sendFile(clientIndexHtml);
      return;
    }
    next();
  });
}

// These must stay last: anything not matched above is a 404,
// and any error thrown above ends up in errorHandler
app.use(notFound);
app.use(errorHandler);

