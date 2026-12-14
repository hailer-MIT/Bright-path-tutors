import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { MemberShell } from "@/components/member-shell";
import { getAccountState } from "@/lib/account.functions";
import { safeAccountRedirect } from "@/lib/account-policy";
import { getDashboardCounts } from "@/lib/dashboard-counts.functions";
// Portable Better Auth gate, distinct from the integration-managed Cloud Auth layout.
export const Route = createFileRoute("/_member")({
  beforeLoad: async ({ location }) => {
    const state = await getAccountState();
    if (!state.account?.user.emailVerified) throw redirect({ to: "/auth", search: { redirect: safeAccountRedirect(location.pathname) } });
    return { account: state.account };
  },
  // Badge source. Revalidated on navigation and after router.invalidate(), so counts stay
  // fresh after an admin action without blocking the initial page render if counts fail.
  loader: async () => ({ counts: await getDashboardCounts().catch(() => null) }),
  component: MemberLayout,
});

function MemberLayout() {
  const { account } = Route.useRouteContext();
  const { counts } = Route.useLoaderData();
  return <MemberShell account={account} counts={counts}><Outlet /></MemberShell>;
}
