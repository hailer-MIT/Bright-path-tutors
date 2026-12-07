// Private R2 uploads (binding PRIVATE_UPLOADS). Only available on the Cloudflare Worker.
type R2Bucket = { put(key: string, value: ArrayBuffer, opts?: { httpMetadata?: { contentType?: string } }): Promise<unknown>; get(key: string): Promise<{ body: ReadableStream; httpMetadata?: { contentType?: string } } | null>; delete?(key: string): Promise<void> };

export const UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
export const RESOURCE_MAX_BYTES = 20 * 1024 * 1024;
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

/** Check the actual file signature; browser-provided MIME types and extensions are untrusted. */
export function checkUploadContent(type: string, bytes: Uint8Array) {
  if (type === "application/pdf") {
    return bytes.length >= 5 && new TextDecoder().decode(bytes.subarray(0, 5)) === "%PDF-" ? null : "The selected PDF file is invalid.";
  }
  if (type === "image/png") {
    const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    return signature.every((value, i) => bytes[i] === value) ? null : "The selected PNG file is invalid.";
  }
  if (type === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? null : "The selected JPG file is invalid.";
  }
  return "Only PDF, JPG or PNG files are accepted.";
}

export function checkResourcePdf(size: number, bytes: Uint8Array) {
  if (!size) return "The selected PDF file is empty.";
  if (size > RESOURCE_MAX_BYTES) return "Course PDFs must be 20 MB or smaller.";
  return bytes.length >= 5 && new TextDecoder().decode(bytes.subarray(0, 5)) === "%PDF-" ? null : "The selected PDF file is invalid.";
}

