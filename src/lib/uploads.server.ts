// Private R2 uploads (binding PRIVATE_UPLOADS). Only available on the Cloudflare Worker.
type R2Bucket = { put(key: string, value: ArrayBuffer, opts?: { httpMetadata?: { contentType?: string } }): Promise<unknown>; get(key: string): Promise<{ body: ReadableStream; httpMetadata?: { contentType?: string } } | null> };

export const UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
export const UPLOAD_TYPES: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };

export async function privateBucket(): Promise<R2Bucket | null> {
  const g = globalThis as { __env__?: Record<string, unknown> };
  if (g.__env__?.["PRIVATE_UPLOADS"]) return g.__env__["PRIVATE_UPLOADS"] as R2Bucket;
  try {
    const mod = "cloudflare:workers";
    const { env } = (await import(/* @vite-ignore */ mod)) as { env: Record<string, unknown> };
    return (env["PRIVATE_UPLOADS"] as R2Bucket) ?? null;
  } catch { return null; }
}

/** Returns an error message, or null when the file is acceptable. */
export function checkUpload(file: { size: number; type: string }) {
  if (!UPLOAD_TYPES[file.type]) return "Only PDF, JPG or PNG files are accepted.";
  if (file.size > UPLOAD_MAX_BYTES) return "Each file must be 5 MB or smaller.";
  if (file.size === 0) return "A selected file is empty.";
  return null;
}
