import { connection } from "next/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { verifyAdminOrEmployee, verifyEmployee } from "@/lib/employee-auth";
import OpportunitiesContent from "./opportunities-content";


export default async function OpportunitiesPage() {
  await connection();

  const incomingHeaders = await headers();
  const request = new Request("http://localhost/", {
    headers: {
      cookie: incomingHeaders.get("cookie") || "",
    },
  });

  try {
    await verifyAdminOrEmployee(request, "opportunities");
  } catch {
    const employee = await verifyEmployee(request).catch(() => null);
    if (!employee) redirect("/");

    const firstAllowed = employee.permissions.find((permission) =>
      ["overview", "students", "institutions", "opportunities", "mentors", "events", "subscriptions", "analytics", "announcements"].includes(permission)
    );

    redirect(firstAllowed ? `/${firstAllowed}` : "/");
  }

  return <OpportunitiesContent />;
}
