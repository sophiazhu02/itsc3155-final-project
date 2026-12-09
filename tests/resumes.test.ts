import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { HttpError } from "../src/middleware/errors.js";
import {
  getSignedResumeUrl,
  isStorageConfigured,
  removeResumeFiles,
  uploadResumeFile,
} from "../src/storage/resumeStorage.js";
import {
  createAuthenticatedUser,
  createTestListing,
  testUser,
} from "./helpers.js";

vi.mock("../src/storage/resumeStorage.js", () => ({
  isStorageConfigured: vi.fn(),
  uploadResumeFile: vi.fn(),
  removeResumeFiles: vi.fn(),
  getSignedResumeUrl: vi.fn(),
}));

const DOCX_TYPE =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const pdf = Buffer.from("%PDF-1.4\ntest resume");
const docx = Buffer.from("PK\x03\x04test resume");
const signedUrl = "https://storage.example.com/signed";
const secondUser = { ...testUser, email: "second@example.com" };

type Agent = Awaited<ReturnType<typeof createAuthenticatedUser>>["agent"];

function upload(agent: Agent, buffer = pdf, filename = "My Resume.pdf") {
  return agent.post("/api/resumes").attach("file", buffer, filename);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(isStorageConfigured).mockReturnValue(true);
  vi.mocked(getSignedResumeUrl).mockResolvedValue(signedUrl);
});

describe("Resume upload", () => {
  it("uploads a PDF and names it after the file", async () => {
    const { agent, user } = await createAuthenticatedUser();

    const response = await upload(agent).expect(201);

    expect(response.body.user_id).toBe(user.id);
    expect(response.body.name).toBe("My Resume");
    expect(response.body.original_filename).toBe("My Resume.pdf");
    expect(response.body.content_type).toBe("application/pdf");
    expect(response.body.storage_key).toMatch(
      new RegExp(`^${user.id}/[0-9a-f-]{36}\\.pdf$`)
    );
    expect(uploadResumeFile).toHaveBeenCalledWith(
      response.body.storage_key,
      pdf,
      "application/pdf"
    );
  });

  it("uses the given name and takes the type from the extension", async () => {
    const { agent } = await createAuthenticatedUser();

    const response = await agent
      .post("/api/resumes")
      .field("name", "  Data roles  ")
      .attach("file", docx, {
        filename: "résumé.DOCX",
        contentType: "text/html",
      })
      .expect(201);

    expect(response.body.name).toBe("Data roles");
    expect(response.body.original_filename).toBe("résumé.DOCX");
    expect(response.body.content_type).toBe(DOCX_TYPE);
  });

  it("rejects logged-out uploads", async () => {
    await request(app)
      .post("/api/resumes")
      .attach("file", pdf, "resume.pdf")
      .expect(401);

    expect(uploadResumeFile).not.toHaveBeenCalled();
  });

  it.each([
    ["resume.txt", Buffer.from("plain text")],
    ["renamed.pdf", Buffer.from("plain text")],
    ["docx-renamed.pdf", docx],
  ])("rejects a file that isn't a PDF or DOCX: %s", async (name, buffer) => {
    const { agent } = await createAuthenticatedUser();

    const response = await upload(agent, buffer, name).expect(400);

    expect(response.body.error).toBe("Only PDF and DOCX files are allowed.");
    expect(uploadResumeFile).not.toHaveBeenCalled();
  });

  it("rejects missing files, long names and malformed bodies", async () => {
    const { agent } = await createAuthenticatedUser();

    await agent.post("/api/resumes").field("name", "No file").expect(400);
    await upload(agent).field("name", "a".repeat(101)).expect(400);
    await agent
      .post("/api/resumes")
      .set("Content-Type", "multipart/form-data")
      .send("not multipart")
      .expect(400);

    expect(uploadResumeFile).not.toHaveBeenCalled();
  });

  it("rejects files over 5 MB", async () => {
    const { agent } = await createAuthenticatedUser();
    const large = Buffer.concat([pdf, Buffer.alloc(5 * 1024 * 1024)]);

    const response = await upload(agent, large).expect(413);

    expect(response.body.error).toBe("File is too large (max 5 MB).");
  });

  it("returns 503 when storage isn't configured", async () => {
    const { agent } = await createAuthenticatedUser();
    vi.mocked(isStorageConfigured).mockReturnValue(false);

    const response = await upload(agent).expect(503);

    expect(response.body.error).toBe("File storage isn't configured.");
  });
});

describe("Resume download and delete", () => {
  it("redirects the owner to a signed URL", async () => {
    const { agent } = await createAuthenticatedUser();
    const pdfRow = (await upload(agent).expect(201)).body;
    const docxRow = (await upload(agent, docx, "cv.docx").expect(201)).body;

    const response = await agent
      .get(`/api/resumes/${pdfRow.id}/download`)
      .expect(302);
    expect(response.headers.location).toBe(signedUrl);
    expect(getSignedResumeUrl).toHaveBeenLastCalledWith(
      pdfRow.storage_key,
      undefined
    );

    await agent.get(`/api/resumes/${docxRow.id}/download`).expect(302);
    expect(getSignedResumeUrl).toHaveBeenLastCalledWith(
      docxRow.storage_key,
      "cv.docx"
    );
  });

  it("blocks another user's download and delete", async () => {
    const { agent } = await createAuthenticatedUser();
    const resume = (await upload(agent).expect(201)).body;
    const { agent: secondAgent } = await createAuthenticatedUser(secondUser);

    await secondAgent.get(`/api/resumes/${resume.id}/download`).expect(403);
    await secondAgent.delete(`/api/resumes/${resume.id}`).expect(403);

    expect(getSignedResumeUrl).not.toHaveBeenCalled();
    expect(removeResumeFiles).not.toHaveBeenCalled();
  });

  it("keeps the row when removing the file fails", async () => {
    const { agent } = await createAuthenticatedUser();
    const resume = (await upload(agent).expect(201)).body;

    vi.mocked(removeResumeFiles).mockRejectedValueOnce(
      new HttpError(502, "File storage failed. Try again.")
    );
    const response = await agent
      .delete(`/api/resumes/${resume.id}`)
      .expect(502);
    expect(response.body.error).toBe("File storage failed. Try again.");
    await agent.get(`/api/resumes/${resume.id}`).expect(200);

    await agent.delete(`/api/resumes/${resume.id}`).expect(204);
    expect(removeResumeFiles).toHaveBeenLastCalledWith([resume.storage_key]);
    await agent.get(`/api/resumes/${resume.id}`).expect(404);
  });
});

describe("Account deletion with resumes", () => {
  it("removes the files, and still succeeds when storage fails", async () => {
    const { agent } = await createAuthenticatedUser();
    const resume = (await upload(agent).expect(201)).body;
    vi.mocked(removeResumeFiles).mockRejectedValueOnce(
      new HttpError(502, "File storage failed. Try again.")
    );

    await agent
      .delete("/api/users/me")
      .send({ password: testUser.password })
      .expect(204);

    expect(removeResumeFiles).toHaveBeenCalledWith([resume.storage_key]);
    await agent.get("/api/auth/me").expect(401);
  });
});

describe("Application resume ownership", () => {
  it("rejects another user's resume and allows your own or null", async () => {
    const { agent } = await createAuthenticatedUser();
    const resume = (await upload(agent).expect(201)).body;
    const { agent: secondAgent } = await createAuthenticatedUser(secondUser);
    const ownResume = (await upload(secondAgent).expect(201)).body;
    const listing = await createTestListing(secondAgent);
    const fields = { job_listing_id: listing.id, status: "Applied" };

    const rejected = await secondAgent
      .post("/api/applications")
      .send({ ...fields, resume_id: resume.id })
      .expect(400);
    expect(rejected.body.error).toBe("Resume not found.");

    const { body: application } = await secondAgent
      .post("/api/applications")
      .send({ ...fields, resume_id: ownResume.id })
      .expect(201);
    expect(application.resume_id).toBe(ownResume.id);

    await secondAgent
      .patch(`/api/applications/${application.id}`)
      .send({ resume_id: resume.id })
      .expect(400);

    const cleared = await secondAgent
      .patch(`/api/applications/${application.id}`)
      .send({ resume_id: null })
      .expect(200);
    expect(cleared.body.resume_id).toBeNull();
  });
});
