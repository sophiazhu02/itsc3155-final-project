import { randomUUID } from "node:crypto";
import path from "node:path";
import { Router, type RequestHandler } from "express";
import multer from "multer";
import {
  getResumesByUser,
  getResumeById,
  createResume,
  updateResume,
  deleteResume,
} from "../dal/resumes.js";
import { HttpError } from "../middleware/errors.js";
import { assertOwner, requireAuth } from "../middleware/currentUser.js";
import {
  getSignedResumeUrl,
  isStorageConfigured,
  removeResumeFiles,
  uploadResumeFile,
} from "../storage/resumeStorage.js";

export const resumesRouter = Router();

function validateId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    throw new HttpError(404, "Resume not found");
  }
  return id;
}

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_NAME_LENGTH = 100;

const FILE_TYPES = {
  pdf: {
    contentType: "application/pdf",
    signature: Buffer.from("%PDF-"),
  },
  docx: {
    contentType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    signature: Buffer.from("PK\x03\x04"),
  },
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES },
  defParamCharset: "utf8",
}).single("file");

// Runs before the body is parsed, so rejected requests are never buffered
const requireUploadAccess: RequestHandler = (req, _res, next) => {
  requireAuth(req);
  if (!isStorageConfigured()) {
    throw new HttpError(503, "File storage isn't configured.");
  }
  next();
};

// Anything that isn't a MulterError here is a malformed multipart body
const parseUpload: RequestHandler = (req, res, next) => {
  upload(req, res, (err: unknown) => {
    if (err && !(err instanceof multer.MulterError)) {
      next(new HttpError(400, "Malformed file upload."));
      return;
    }
    next(err);
  });
};

function checkFileType(file: Express.Multer.File) {
  const ext = path.extname(file.originalname).slice(1).toLowerCase();
  if (ext === "pdf" || ext === "docx") {
    const { contentType, signature } = FILE_TYPES[ext];
    if (file.buffer.subarray(0, signature.length).equals(signature)) {
      return { ext, contentType };
    }
  }
  throw new HttpError(400, "Only PDF and DOCX files are allowed.");
}

function checkNameLength(name: string): string {
  if (name.length > MAX_NAME_LENGTH) {
    throw new HttpError(
      400,
      `name must be ${MAX_NAME_LENGTH} characters or fewer`,
    );
  }
  return name;
}

function uploadName(raw: unknown, filename: string): string {
  if (raw !== undefined && typeof raw !== "string") {
    throw new HttpError(400, "name must be text");
  }
  const name = raw?.trim();
  if (name) return checkNameLength(name);
  return path.parse(filename).name.trim().slice(0, MAX_NAME_LENGTH) || "Resume";
}

// GET /api/resumes
resumesRouter.get("/", async (req, res) => {
  const userId = requireAuth(req);
  const resumes = await getResumesByUser(userId);
  res.status(200).json(resumes);
});

// GET /api/resumes/:id
resumesRouter.get("/:id", async (req, res) => {
  const id = validateId(req.params.id);
  const resume = await getResumeById(id);
  if (!resume) throw new HttpError(404, "Resume not found");
  assertOwner(req, resume.user_id);
  res.status(200).json(resume);
});

// GET /api/resumes/:id/download
// Redirects to a short-lived signed URL. PDFs open in the browser; DOCX files
// download under their original filename.
resumesRouter.get("/:id/download", async (req, res) => {
  const id = validateId(req.params.id);
  const resume = await getResumeById(id);
  if (!resume) throw new HttpError(404, "Resume not found");
  assertOwner(req, resume.user_id);

  const url = await getSignedResumeUrl(
    resume.storage_key,
    resume.content_type === FILE_TYPES.pdf.contentType
      ? undefined
      : resume.original_filename,
  );
  res.redirect(302, url);
});

// POST /api/resumes
// multipart/form-data: file (PDF or DOCX, max 5 MB), name (optional; defaults
// to the filename without its extension)
resumesRouter.post("/", requireUploadAccess, parseUpload, async (req, res) => {
  const userId = requireAuth(req);
  const file = req.file;
  if (!file) throw new HttpError(400, "file is required");

  const { ext, contentType } = checkFileType(file);
  const name = uploadName(req.body?.name, file.originalname);
  const storageKey = `${userId}/${randomUUID()}.${ext}`;

  await uploadResumeFile(storageKey, file.buffer, contentType);

  let resume;
  try {
    resume = await createResume({
      user_id: userId,
      name,
      storage_key: storageKey,
      original_filename: file.originalname,
      content_type: contentType,
    });
  } catch (err) {
    try {
      await removeResumeFiles([storageKey]);
    } catch {
      console.error(`Orphaned resume file: ${storageKey}`);
    }
    throw err;
  }
  res.status(201).json(resume);
});

// PATCH /api/resumes/:id
resumesRouter.patch("/:id", async (req, res) => {
  const id = validateId(req.params.id);
  const existing = await getResumeById(id);
  if (!existing) throw new HttpError(404, "Resume not found");
  assertOwner(req, existing.user_id);

  const { name } = req.body ?? {};

  if (typeof name !== "string" || !name.trim()) {
    throw new HttpError(400, "name is required");
  }

  const resume = await updateResume(id, {
    name: checkNameLength(name.trim()),
  });
  if (!resume) throw new HttpError(404, "Resume not found");
  res.status(200).json(resume);
});

// DELETE /api/resumes/:id
resumesRouter.delete("/:id", async (req, res) => {
  const id = validateId(req.params.id);
  const existing = await getResumeById(id);
  if (!existing) throw new HttpError(404, "Resume not found");
  assertOwner(req, existing.user_id);

  // File first: if storage fails, the row stays so the user can try again
  await removeResumeFiles([existing.storage_key]);

  const deleted = await deleteResume(id);
  if (!deleted) throw new HttpError(404, "Resume not found");
  res.status(204).send();
});
