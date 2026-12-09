import "dotenv/config";
import express from "express";
import session from "express-session";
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

const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret) {
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be set in production");
  }
  console.warn("SESSION_SECRET is missing from .env; using insecure dev fallback");
}

// Parse JSON request bodies into req.body
app.use(express.json());

// Cookie-backed sessions (sameSite: "lax" allows the GitHub OAuth redirect back)
app.use(
  session({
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

// These must stay last: anything not matched above is a 404,
// and any error thrown above ends up in errorHandler
app.use(notFound);
app.use(errorHandler);

