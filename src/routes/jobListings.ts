import { Router } from "express";
import {
  getJobListingSummaries,
  getJobListingSummaryById,
  getJobListingById,
  createJobListing,
  updateJobListing,
  deleteJobListing,
} from "../dal/jobListings.js";
import {
  getCompanyById,
  findOrCreateCompanyByName,
} from "../dal/companies.js";
import {
  isPgError,
  PG_FOREIGN_KEY_VIOLATION,
  PG_UNIQUE_VIOLATION,
} from "../database/pgErrors.js";
import { HttpError } from "../middleware/errors.js";
import { assertOwner, requireAuth } from "../middleware/currentUser.js";

export const jobListingsRouter = Router();

function validateId(raw: string, label = "Job listing"): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    throw new HttpError(404, `${label} not found`);
  }
  return id;
}

// GET /api/job-listings?company_id=&created_by=
jobListingsRouter.get("/", async (req, res) => {
  if (req.query.company_id) {
    const companyId = Number(req.query.company_id);
    if (!Number.isInteger(companyId) || companyId < 1) {
      throw new HttpError(400, "Invalid company_id");
    }
    const listings = await getJobListingSummaries({ companyId });
    return res.status(200).json(listings);
  }

  if (req.query.created_by) {
    const userId = Number(req.query.created_by);
    if (!Number.isInteger(userId) || userId < 1) {
      throw new HttpError(400, "Invalid created_by");
    }
    const listings = await getJobListingSummaries({ createdBy: userId });
    return res.status(200).json(listings);
  }

  const listings = await getJobListingSummaries();
  res.status(200).json(listings);
});

// GET /api/job-listings/:id (includes company_name and post_count)
jobListingsRouter.get("/:id", async (req, res) => {
  const id = validateId(req.params.id);
  const listing = await getJobListingSummaryById(id);
  if (!listing) throw new HttpError(404, "Job listing not found");
  res.status(200).json(listing);
});

// Uses company_id if given, otherwise finds or creates a company by name
async function resolveCompanyId(
  companyId: unknown,
  companyName: unknown,
): Promise<number> {
  if (companyId !== undefined && companyId !== null && companyId !== "") {
    const id = Number(companyId);
    const company =
      Number.isInteger(id) && id >= 1 && id <= 2147483647
        ? await getCompanyById(id)
        : undefined;
    if (!company) throw new HttpError(400, "Company not found");
    return company.id;
  }

  if (typeof companyName === "string" && companyName.trim()) {
    const company = await findOrCreateCompanyByName(companyName.trim());
    return company.id;
  }

  throw new HttpError(400, "company is required");
}

// Lowercase host, no protocol, hash or trailing slash, so the same posting
// pasted twice (http vs https, extra "/") is caught as a duplicate
function normalizeUrl(url: URL): string {
  const path = url.pathname.replace(/\/+$/, "");
  return `${url.host}${path}${url.search}`;
}

function parseListingUrl(raw: unknown): URL | null {
  if (raw === undefined || raw === null || raw === "") return null;
  if (typeof raw !== "string") throw new HttpError(400, "url must be a link");

  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new HttpError(400, "url must be a full link starting with http:// or https://");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new HttpError(400, "url must be a full link starting with http:// or https://");
  }
  return url;
}

// Trims strings and turns empty form fields into null
function optionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return value.trim() || null;
}

// POST /api/job-listings
// Send company_id, or company_name to find/create the company.
jobListingsRouter.post("/", async (req, res) => {
  const {
    company_id,
    company_name,
    title,
    description,
    location,
    city,
    state,
    employment_type,
    url,
    normalized_url,
    external_job_id,
    posted_at,
  } = req.body ?? {};

  if (typeof title !== "string" || !title.trim()) {
    throw new HttpError(400, "title is required");
  }

  const listingUrl = parseListingUrl(url);
  const createdBy = requireAuth(req);
  const companyId = await resolveCompanyId(company_id, company_name);

  let created;
  try {
    created = await createJobListing({
      company_id: companyId,
      created_by: createdBy,
      title: title.trim(),
      description: optionalText(description),
      location: optionalText(location),
      city: optionalText(city),
      state: optionalText(state),
      employment_type: optionalText(employment_type),
      url: listingUrl?.href ?? null,
      normalized_url:
        optionalText(normalized_url) ?? (listingUrl && normalizeUrl(listingUrl)),
      external_job_id: optionalText(external_job_id),
      posted_at: posted_at ? new Date(posted_at) : null,
    });
  } catch (err) {
    if (isPgError(err, PG_UNIQUE_VIOLATION)) {
      throw new HttpError(409, "This listing already exists");
    }
    if (isPgError(err, PG_FOREIGN_KEY_VIOLATION)) {
      throw new HttpError(400, "user_id does not match a user");
    }
    throw err;
  }

  // Same shape as GET, so the client can show it right away
  const listing = await getJobListingSummaryById(created.id);
  res.status(201).json(listing);
});

// PATCH /api/job-listings/:id
jobListingsRouter.patch("/:id", async (req, res) => {
  const id = validateId(req.params.id);
  const existing = await getJobListingById(id);
  if (!existing) throw new HttpError(404, "Job listing not found");
  assertOwner(req, existing.created_by);

  const allowedFields = [
    "title",
    "description",
    "location",
    "city",
    "state",
    "employment_type",
    "url",
    "normalized_url",
    "external_job_id",
    "posted_at",
    "company_id",
  ] as const;

  const updates: Record<string, unknown> = {};
  for (const field of allowedFields) {
    if (field in (req.body ?? {})) {
      updates[field] = req.body[field] ?? null;
    }
  }

  if (Object.keys(updates).length === 0) {
    throw new HttpError(400, "No valid fields to update");
  }

  const listing = await updateJobListing(id, updates);
  if (!listing) throw new HttpError(404, "Job listing not found");
  res.status(200).json(listing);
});

// DELETE /api/job-listings/:id
jobListingsRouter.delete("/:id", async (req, res) => {
  const id = validateId(req.params.id);
  const existing = await getJobListingById(id);
  if (!existing) throw new HttpError(404, "Job listing not found");
  assertOwner(req, existing.created_by);

  const deleted = await deleteJobListing(id);
  if (!deleted) throw new HttpError(404, "Job listing not found");
  res.status(204).send();
});
