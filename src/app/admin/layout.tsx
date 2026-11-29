import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminShell } from "@/components/admin-shell";
import { safeAdminPath } from "@/lib/safe-navigation";
import { ROLE } from "@/lib/roles";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [requestHeaders, cookieStore] = await Promise.all([headers(), cookies()]);
  const requestPath = requestHeaders.get("x-deshdak-request-path") ?? "/admin";
  const pathname = requestPath.split("?")[0].replace(/\/$/, "");
  const next = encodeURIComponent(safeAdminPath(requestPath));
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySession(token) : null;
  if (session?.portal === "admin" && session.identityRoles.includes(ROLE.ADMIN) && session.mfaRequired && !session.mfaVerifiedAt) redirect(requestPath === "/admin" ? "/security/mfa" : `/security/mfa?next=${next}`);
  if (pathname === "/admin/login" || pathname === "/admin/setup") return children;
  if (!session?.roles.includes(ROLE.ADMIN) || session.portal !== "admin") redirect(`/admin/login?next=${next}`);
  return <Suspense fallback={children}><AdminShell adminName={session.fullName}>{children}</AdminShell></Suspense>;
}
