import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAdminOrEmployee } from "@/lib/employee-auth";

function toDate(value: any): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value.toDate === "function") return value.toDate();
  return null;
}

function expired(deadline?: string): boolean {
  if (!deadline) return false;

  const date = new Date(`${deadline.slice(0, 10)}T23:59:59`);
  return !Number.isNaN(date.getTime()) && date.getTime() < Date.now();
}

export async function GET(request: Request) {
  try {
    await verifyAdminOrEmployee(request, "overview");

    const [
      usersSnapshot,
      opportunitiesSnapshot,
      applicationsSnapshot,
      paymentsSnapshot,
    ] = await Promise.all([
      adminDb.collection("users").get(),
      adminDb.collection("opportunities").get(),
      adminDb.collection("applications").get(),
        adminDb.collection("payments").get(),
      adminDb.collection("payments").get(),
    ]);

    const users = usersSnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    const opportunities = opportunitiesSnapshot.docs.map((doc) => doc.data());

    const students = users.filter((user: any) => {
      const roles = Array.isArray(user.roles) ? user.roles : [];
      return (
        (user.activeRole === "user" ||
          (!user.activeRole && user.role === "user")) &&
        !roles.includes("mentor") &&
        !roles.includes("institution")
      );
    });

    const institutions = users.filter(
      (user: any) =>
        String(user.activeRole || user.role || "").toLowerCase() ===
        "institution"
    );

    const mentors = users.filter(
      (user: any) =>
        String(user.activeRole || user.role || "").toLowerCase() === "mentor"
    );

    const events = opportunities.filter(
      (item: any) =>
        String(item.type || item.category || "").toLowerCase() === "event"
    );

    const now = Date.now();

    const isExpired = (deadline?: string) => {
      if (!deadline) return false;
      const date = new Date(`${deadline.slice(0, 10)}T23:59:59`);
      return !Number.isNaN(date.getTime()) && date.getTime() < now;
    };

    const archivedOpportunities = opportunities.filter((item) =>
      isExpired(item.deadline)
    );
    const activeOpportunities = opportunities.filter(
      (item) => !isExpired(item.deadline) && item.status !== "draft"
    );
    const draftOpportunities = opportunities.filter(
      (item) => !isExpired(item.deadline) && item.status === "draft"
    );

    // Subscription lifecycle, matching the Subscriptions API.
    const lifecycle = users.flatMap((user: any) => {
      const roleValue = String(
        user.activeRole || user.role || ""
      ).toLowerCase();

      const role = roleValue === "user" ? "student" : roleValue;

      if (!["student", "mentor", "institution"].includes(role)) {
        return [];
      }

      const prefix =
        role === "student" ? "studentPro" : `${role}Subscription`;

      const startField =
        role === "student" ? "studentProStartsAt" : `${prefix}StartsAt`;

      const endField =
        role === "student" ? "studentProEndsAt" : `${prefix}EndsAt`;

      const start = toDate(user[startField]);
      const end = toDate(user[endField]);

      let lifecycleStatus = "inactive";

      if (start && start.getTime() > now && end && end > start) {
        lifecycleStatus = "upcoming";
      } else if (
        start &&
        start.getTime() <= now &&
        end &&
        end.getTime() > now
      ) {
        lifecycleStatus = "active";
      } else if (end && end.getTime() <= now) {
        lifecycleStatus = "expired";
      }

      return [{ role, lifecycleStatus }];
    });

    const activeSubscriptions = lifecycle.filter(
      (item) => item.lifecycleStatus === "active"
    ).length;

    const institutionTrials = institutions.filter((user: any) => {
      const trialEnd = toDate(user.institutionTrialEndsAt);
      return !!trialEnd && trialEnd.getTime() > now;
    }).length;

    const mentorTrials = mentors.filter((user: any) => {
      const trialEnd = toDate(user.mentorTrialEndsAt);
      return !!trialEnd && trialEnd.getTime() > now;
    }).length;

    const expiredAccess =
      institutions.filter((user: any) => {
        const trialEnd = toDate(user.institutionTrialEndsAt);
        const start = toDate(user.institutionSubscriptionStartsAt);
        const end = toDate(user.institutionSubscriptionEndsAt);

        const trialActive = !!trialEnd && trialEnd.getTime() > now;
        const subscriptionActive =
          String(user.institutionSubscriptionStatus || "").toLowerCase() ===
            "active" &&
          !!start &&
          !!end &&
          start.getTime() <= now &&
          end.getTime() > now;

        return !trialActive && !subscriptionActive;
      }).length +
      mentors.filter((user: any) => {
        const trialEnd = toDate(user.mentorTrialEndsAt);
        return !trialEnd || trialEnd.getTime() <= now;
      }).length;

    // Revenue: only captured payments, using the same minor-unit
    // conversion and currency handling as the Subscriptions API.
    const payments = paymentsSnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    const capturedPayments = payments.filter(
      (payment: any) =>
        String(payment.status || "").toLowerCase() === "captured"
    );

    const revenue = {
      INR: {
        amount:
          capturedPayments
            .filter(
              (payment: any) =>
                String(payment.currency || "").toUpperCase() === "INR"
            )
            .reduce(
              (total: number, payment: any) =>
                total + Number(payment.amount || 0),
              0
            ) / 100,
        transactions: capturedPayments.filter(
          (payment: any) =>
            String(payment.currency || "").toUpperCase() === "INR"
        ).length,
      },
      USD: {
        amount:
          capturedPayments
            .filter(
              (payment: any) =>
                String(payment.currency || "").toUpperCase() === "USD"
            )
            .reduce(
              (total: number, payment: any) =>
                total + Number(payment.amount || 0),
              0
            ) / 100,
        transactions: capturedPayments.filter(
          (payment: any) =>
            String(payment.currency || "").toUpperCase() === "USD"
        ).length,
      },
    };

    const registrationsByMonth = new Map<string, number>();

    for (const user of users as any[]) {
      const date = toDate(user.createdAt);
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
        active: activeOpportunities.length,
        draft: draftOpportunities.length,
        archived: archivedOpportunities.length,
      },

      events: {
        total: events.length,
        active: events.filter((item: any) => item.status === "active").length,
      },

      applications: {
        total: applicationsSnapshot.size,
      },

      registrationTrend,

      access: {
        institutionTrials,
        mentorTrials,
        activeSubscriptions,
        expiredAccess,
      },

      revenue,
      paymentHistoryAvailable: true,
      paymentRecordsReturned: payments.length,
      capturedTransactions: capturedPayments.length,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Request failed";

    const status =
      message.toLowerCase().includes("authentication") ||
      message.toLowerCase().includes("session") ||
      message.toLowerCase().includes("authorized")
        ? 401
        : 500;

    console.error("Overview API failed:", error);

    return NextResponse.json({ error: message }, { status });
  }
}
