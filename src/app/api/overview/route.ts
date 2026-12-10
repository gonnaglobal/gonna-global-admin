import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAdminOrEmployee } from "@/lib/employee-auth";

function toDate(value: any): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value.toDate === "function") return value.toDate();
  return null;
}

export async function GET(request: Request) {
  try {
    await verifyAdminOrEmployee(request, "overview");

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
      (user) => String(user.activeRole || user.role || "").toLowerCase() === "institution"
    );

    const mentors = users.filter(
      (user) => String(user.activeRole || user.role || "").toLowerCase() === "mentor"
    );

    const events = opportunities.filter(
      (item) => String(item.type || item.category || "").toLowerCase() === "event"
    );

    const now = Date.now();

    const institutionAccess = institutions.map((user) => {
      const trialEnd = toDate(user.institutionTrialEndsAt);
      const subscriptionStart = toDate(user.institutionSubscriptionStartsAt);
      const subscriptionEnd = toDate(user.institutionSubscriptionEndsAt);

      const trialActive = !!trialEnd && trialEnd.getTime() > now;
      const subscriptionActive =
        user.institutionSubscriptionStatus === "active" &&
        !!subscriptionStart &&
        !!subscriptionEnd &&
        subscriptionStart.getTime() <= now &&
        subscriptionEnd.getTime() > now;

      return { trialActive, subscriptionActive, accessAllowed: trialActive || subscriptionActive };
    });

    const mentorAccess = mentors.map((user) => {
      const trialEnd = toDate(user.mentorTrialEndsAt);
      const trialActive = !!trialEnd && trialEnd.getTime() > now;
      return { trialActive, accessAllowed: trialActive };
    });

    const registrationsByMonth = new Map<string, number>();

    for (const user of users) {
      const date = toDate(user.createdAt);
      if (!date) continue;

      const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      registrationsByMonth.set(month, (registrationsByMonth.get(month) ?? 0) + 1);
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
        active: opportunities.filter((item) => item.status === "active").length,
        draft: opportunities.filter((item) => item.status === "draft").length,
        archived: opportunities.filter((item) => item.status === "archived").length,
      },
      events: {
        total: events.length,
        active: events.filter((item) => item.status === "active").length,
      },
      applications: { total: applicationsSnapshot.size },
      registrationTrend,
      access: {
        institutionTrials: institutionAccess.filter((item) => item.trialActive).length,
        mentorTrials: mentorAccess.filter((item) => item.trialActive).length,
        activeSubscriptions: institutionAccess.filter((item) => item.subscriptionActive).length,
        expiredAccess: [
          ...institutionAccess,
          ...mentorAccess,
        ].filter((item) => !item.accessAllowed).length,
      },
      paymentHistoryAvailable: false,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Request failed";
    const status =
      message.toLowerCase().includes("authentication") ||
      message.toLowerCase().includes("session") ||
      message.toLowerCase().includes("authorized")
        ? 401
        : 500;

    return NextResponse.json({ error: message }, { status });
  }
}
