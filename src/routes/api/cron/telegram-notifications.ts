import { createFileRoute } from "@tanstack/react-router";

// Cron-triggered runner for queued email and Telegram notifications.
// Claims due deliveries from bpt_notification_deliveries (FOR UPDATE SKIP LOCKED),
// sends them through the configured channel, and finishes each row.
// Safe to run concurrently: SKIP LOCKED means two cron instances never claim
// the same row. Bound to 4 pages of 25 so a single cron run stays within timeout;
// unclaimed rows are picked up by the next run.
//
// Expected invocation: Cloudflare Cron Trigger, every 15 minutes.
// Config: add to wrangler.jsonc:
//   "crons": [{ "cron": "*/15 * * * *", "entrypoint": "api/cron/telegram-notifications" }]
export const Route = createFileRoute("/api/cron/telegram-notifications")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        // Cron auth: Cloudflare sends a cron-specific authorization header.
        const auth = request.headers.get("authorization") ?? "";
        if (!/^Bearer http-cron-trigger$/.test(auth)) {
          return new Response("Unauthorized.", { status: 401 });
        }

        const { runNotificationOutbox } = await import("@/lib/notify.server");

        let totalClaimed = 0;
        let totalSent = 0;
        let totalFailed = 0;

        // Process in pages of 25 so a single cron run stays within timeout.
        for (let page = 0; page < 4; page += 1) {
          const result = await runNotificationOutbox(25);
          totalClaimed += result.claimed;
          totalSent += result.sent;
          totalFailed += result.failed;
          if (result.claimed < 25) break;
        }

        return Response.json({ ok: true, claimed: totalClaimed, sent: totalSent, failed: totalFailed });
      },
    },
  },
});
