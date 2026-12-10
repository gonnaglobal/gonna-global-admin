import { connection } from "next/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import OverviewContent from "./overview-content";
import {
  verifyAdminOrEmployee,
  verifyEmployee,
} from "@/lib/employee-auth";


export default async function OverviewPage() {
  await connection();

  const incomingHeaders = await headers();
  const request = new Request("http://localhost/", {
    headers: {
      cookie: incomingHeaders.get("cookie") || "",
    },
  });

  try {
    await verifyAdminOrEmployee(request, "overview");
    return <OverviewContent />;
  } catch {
    const employee = await verifyEmployee(request).catch(() => null);

    if (!employee) return <div aria-hidden="true" />;

    const firstAllowed = [
      "students",
      "institutions",
      "opportunities",
      "mentors",
      "events",
      "subscriptions",
      "analytics",
      "announcements",
    ].find((permission) => employee.permissions.includes(permission as (typeof employee.permissions)[number]));

    if (firstAllowed) redirect(`/${firstAllowed}`);

    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-8">
        <h1 className="text-xl font-bold text-slate-900">Access not assigned</h1>
        <p className="mt-2 text-sm text-slate-500">
          Contact your Super Admin to request dashboard access.
        </p>
      </section>
    );
  }
}
