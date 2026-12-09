import "dotenv/config";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { HttpError } from "../middleware/errors.js";

const SIGNED_URL_SECONDS = 60;

let client: SupabaseClient | undefined;

export function isStorageConfigured(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
}

if (!isStorageConfigured()) {
  console.warn(
    "SUPABASE_URL or SUPABASE_SECRET_KEY is missing; resume uploads are disabled",
  );
}

function getBucket() {
  if (!isStorageConfigured()) {
    throw new HttpError(503, "File storage isn't configured.");
  }
  client ??= createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false } },
  );
  return client.storage.from(process.env.SUPABASE_BUCKET || "resumes");
}

type Bucket = ReturnType<typeof getBucket>;

// Supabase returns most failures as { error } but can also throw
async function callStorage<T>(
  action: string,
  call: (
    bucket: Bucket,
  ) => Promise<{ data: T; error: null } | { data: null; error: Error }>,
): Promise<NonNullable<T>> {
  try {
    const result = await call(getBucket());
    if (result.error) throw result.error;
    return result.data as NonNullable<T>;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    console.error(
      `Resume storage ${action} failed:`,
      err instanceof Error ? err.message : "unknown error",
    );
    throw new HttpError(502, "File storage failed. Try again.");
  }
}

export async function uploadResumeFile(
  key: string,
  buffer: Buffer,
  contentType: string,
): Promise<void> {
  await callStorage("upload", (bucket) =>
    bucket.upload(key, buffer, { contentType }),
  );
}

export async function removeResumeFiles(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  await callStorage("remove", (bucket) => bucket.remove(keys));
}

// With downloadFilename the browser saves the file; without it, it opens inline
export async function getSignedResumeUrl(
  key: string,
  downloadFilename?: string,
): Promise<string> {
  const { signedUrl } = await callStorage("sign", (bucket) =>
    bucket.createSignedUrl(key, SIGNED_URL_SECONDS),
  );
  if (!downloadFilename) return signedUrl;

  // Added by hand: supabase-js double-encodes its own `download` option, which
  // garbles filenames containing &, # or accents
  const url = new URL(signedUrl);
  url.searchParams.set("download", downloadFilename);
  return url.toString();
}
