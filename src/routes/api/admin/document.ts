import { createFileRoute } from "@tanstack/react-router";

// Admin-only download of a private application document from R2.
export const Route = createFileRoute("/api/admin/document")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { requireAccount } = await import("@/lib/accounts.server");
        try { await requireAccount(request.headers, true); } catch { return new Response("Forbidden", { status: 403 }); }
        const key = new URL(request.url).searchParams.get("key") ?? "";
        if (!/^applications\/[0-9a-f-]{36}\/(cv|certificate|experience|conduct)\.(pdf|jpg|png)$/.test(key)) return new Response("Not found", { status: 404 });
        const { privateBucket } = await import("@/lib/uploads.server");
        const obj = await (await privateBucket())?.get(key);
        if (!obj) return new Response("Not found", { status: 404 });
        return new Response(obj.body, { headers: { "content-type": obj.httpMetadata?.contentType ?? "application/octet-stream", "cache-control": "private, no-store", "x-content-type-options": "nosniff", "content-disposition": "inline" } });
      },
    },
  },
});
