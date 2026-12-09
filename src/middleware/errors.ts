import type { ErrorRequestHandler, RequestHandler } from "express";
import { MulterError } from "multer";

// Throw this from a route to send a specific status code,
// e.g. throw new HttpError(404, "User not found")
export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export const notFound: RequestHandler = (req, _res, next) => {
  next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

// Express treats middleware with 4 parameters as an error handler
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      res.status(413).json({ error: "File is too large (max 5 MB)." });
      return;
    }
    res.status(400).json({ error: err.message });
    return;
  }

  // Storage errors carry their own client-safe message
  if (err instanceof HttpError && (err.status === 502 || err.status === 503)) {
    res.status(err.status).json({ error: err.message });
    return;
  }

  // express.json() sets status 400 on malformed JSON bodies
  const status = err instanceof HttpError ? err.status : (err.status ?? 500);

  if (status >= 500) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
    return;
  }

  res.status(status).json({ error: err.message });
};
