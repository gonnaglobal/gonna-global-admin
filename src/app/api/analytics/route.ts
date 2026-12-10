import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAdminOrEmployee } from "@/lib/employee-auth";

export async function GET(request: Request) {
  try {
    await verifyAdminOrEmployee(request, "analytics");

    const [usersSnapshot, opportunitiesSnapshot, applicationsSnapshot] =
      await Promise.all([
        adminDb.collection("users").get(),
        adminDb.collection("opportunities").get(),
        adminDb.collection("applications").get(),
      ]);

    const users = usersSnapshot.docs.map((doc) => doc.data());
    const opportunities = opportunitiesSnapshot.docs.map((doc) => doc.data());

    const students = users.filter((user) => {
      const role = user.activeRole || user.role;
      const roles = Array.isArray(user.roles) ? user.roles : [];
      return (
        (role === "user" || (!role && user.role === "user")) &&
        !roles.includes("mentor") &&
        !roles.includes("institution")
      );
    });

    const institutions = users.filter(
      (user) => (user.activeRole || user.role) === "institution"
    );

    const mentors = users.filter(
      (user) => (user.activeRole || user.role) === "mentor"
    );

    const events = opportunities.filter(
      (item) => String(item.type || item.category || "").toLowerCase() === "event"
    );

    const opportunitiesByStatus = {
      active: opportunities.filter((item) => item.status === "active").length,
      draft: opportunities.filter((item) => item.status === "draft").length,
      archived: opportunities.filter((item) => item.status === "archived").length,
    };

    const registrationsByMonth = new Map<string, number>();

    for (const user of users) {
      const date = user.createdAt?.toDate?.();
      if (!date) continue;

      const month = `${date.getFullYear()}-${String(
        date.getMonth() + 1
      ).padStart(2, "0")}`;

      registrationsByMonth.set(
        month,
        (registrationsByMonth.get(month) ?? 0) + 1
      );
    }

    const registrationTrend = Array.from(registrationsByMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([month, count]) => ({ month, count }));

    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      users: {
        total: users.length,
        students: students.length,
        institutions: institutions.length,
        mentors: mentors.length,
      },
      opportunities: {
        total: opportunities.length,
        ...opportunitiesByStatus,
      },
      events: {
        total: events.length,
        active: events.filter((item) => item.status === "active").length,
      },
      applications: {
        total: applicationsSnapshot.size,
      },
      registrationTrend,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Request failed";
    const status =
      message.includes("Authentication") ||
      message.includes("session") ||
      message.includes("authorized")
        ? 401
        : 500;

    return NextResponse.json({ error: message }, { status });
  }
}
