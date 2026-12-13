import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAdminOrEmployee } from "@/lib/employee-auth";

function toIso(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();

  const timestamp = value as { toDate?: () => Date };
  return typeof timestamp.toDate === "function"
    ? timestamp.toDate().toISOString()
    : null;
}

export async function GET(request: Request) {
  try {
    await verifyAdminOrEmployee(request, "subscriptions");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [usersSnapshot, paymentsSnapshot] = await Promise.all([
      adminDb.collection("users").get(),
      adminDb.collection("payments").orderBy("paidAt", "desc").get(),
    ]);

    const now = Date.now();

    const users = usersSnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    })) as Array<Record<string, any> & { id: string }>;

    const institutions = users
      .filter((user) =>
        String(user.activeRole || user.role || "").toLowerCase() === "institution"
      )
      .map((user) => {
        const trialEnd = toIso(user.institutionTrialEndsAt);
        const subscriptionStart = toIso(user.institutionSubscriptionStartsAt);
        const subscriptionEnd = toIso(user.institutionSubscriptionEndsAt);

        const trialActive = !!trialEnd && new Date(trialEnd).getTime() > now;
        const subscriptionActive =
          user.institutionSubscriptionStatus === "active" &&
          !!subscriptionStart &&
          !!subscriptionEnd &&
          new Date(subscriptionStart).getTime() <= now &&
          new Date(subscriptionEnd).getTime() > now;

        return {
          id: user.id,
          name: user.fullName || "Unnamed institution",
          email: user.email || "",
          plan: user.institutionSubscriptionPlan || null,
          subscriptionStatus: user.institutionSubscriptionStatus || "none",
          subscriptionStart,
          subscriptionEnd,
          trialStart: toIso(user.institutionTrialStartedAt),
          trialEnd,
          trialActive,
          subscriptionActive,
          accessAllowed: trialActive || subscriptionActive,
          accessReason: subscriptionActive && !trialActive
            ? "subscription"
            : trialActive
              ? "trial"
              : "expired",
        };
      });

    const mentors = users
      .filter((user) =>
        String(user.activeRole || user.role || "").toLowerCase() === "mentor"
      )
      .map((user) => {
        const trialEnd = toIso(user.mentorTrialEndsAt);
        const trialActive = !!trialEnd && new Date(trialEnd).getTime() > now;

        return {
          id: user.id,
          name: user.fullName || "Unnamed mentor",
          email: user.email || "",
          plan: user.mentorSelectedPlan || null,
          billingCycle: user.mentorBillingCycle || null,
          subscriptionStatus: user.mentorSubscriptionStatus || "not_subscribed",
          trialStart: toIso(user.mentorTrialStartedAt),
          trialEnd,
          trialActive,
          accessAllowed: trialActive,
          accessReason: trialActive ? "trial" : "expired",
        };
      });

    const lifecycle = users.flatMap((user) => {
      const roleValue = String(user.activeRole || user.role || "").toLowerCase();
      const role = roleValue === "user" ? "student" : roleValue;

      if (!["student", "mentor", "institution"].includes(role)) return [];

      const prefix = role === "student" ? "studentPro" : `${role}Subscription`;
      const startField = role === "student" ? "studentProStartsAt" : `${prefix}StartsAt`;
      const endField = role === "student" ? "studentProEndsAt" : `${prefix}EndsAt`;
      const statusField = role === "student" ? "studentProStatus" : `${prefix}Status`;
      const planField = role === "student"
        ? "studentProPlan"
        : role === "mentor"
          ? "mentorSubscriptionPlan"
          : "institutionSubscriptionPlan";

      const start = toIso(user[startField]);
      const end = toIso(user[endField]);
      const startTime = start ? new Date(start).getTime() : null;
      const endTime = end ? new Date(end).getTime() : null;
      const storedStatus = String(user[statusField] || "none").toLowerCase();

      let lifecycleStatus = "inactive";
      if (startTime !== null && startTime > now && endTime !== null && endTime > startTime) {
        lifecycleStatus = "upcoming";
      } else if (startTime !== null && startTime <= now && endTime !== null && endTime > now) {
        lifecycleStatus = "active";
      } else if (endTime !== null && endTime <= now) {
        lifecycleStatus = "expired";
      }

      return [{
        id: user.id,
        userId: user.id,
        name: user.fullName || user.displayName || "Unknown customer",
        email: user.email || "",
        accountType: role,
        plan: String(user[planField] || "No plan"),
        billingCycle: String(
          role === "student" ? user.studentProBillingCycle :
          role === "mentor" ? user.mentorBillingCycle : ""
        ),
        subscriptionStatus: storedStatus,
        lifecycleStatus,
        subscriptionStart: start,
        subscriptionEnd: end,
        trialStart: toIso(
          role === "student" ? null :
          role === "mentor" ? user.mentorTrialStartedAt : user.institutionTrialStartedAt
        ),
        trialEnd: toIso(
          role === "student" ? null :
          role === "mentor" ? user.mentorTrialEndsAt : user.institutionTrialEndsAt
        ),
      }];
    });

    const userById = new Map(users.map((user) => [user.id, user]));

    const payments = paymentsSnapshot.docs.map((doc) => {
      const payment = doc.data();
      const user = userById.get(String(payment.userId || ""));

      return {
        id: doc.id,
        userId: String(payment.userId || ""),
        customerName: user?.fullName || user?.displayName || "Unknown customer",
        customerEmail: user?.email || "",
        accountType: String(payment.accountType || "unknown"),
        plan: String(payment.plan || "Unknown plan"),
        billingCycle: String(payment.billingCycle || ""),
        amount: Number(payment.amount || 0),
        currency: String(payment.currency || "").toUpperCase(),
        status: String(payment.status || "unknown"),
        razorpayOrderId: String(payment.razorpayOrderId || ""),
        razorpayPaymentId: String(payment.razorpayPaymentId || doc.id),
        paidAt: toIso(payment.paidAt),
        accessStartsAt: toIso(payment.accessStartsAt),
        accessEndsAt: toIso(payment.accessEndsAt),
      };
    });

    const capturedPayments = payments.filter(
      (payment) => payment.status.toLowerCase() === "captured"
    );

    const revenue = {
      INR: {
        amount: capturedPayments
          .filter((payment) => payment.currency === "INR")
          .reduce((total, payment) => total + payment.amount, 0) / 100,
        transactions: capturedPayments.filter((payment) => payment.currency === "INR").length,
      },
      USD: {
        amount: capturedPayments
          .filter((payment) => payment.currency === "USD")
          .reduce((total, payment) => total + payment.amount, 0) / 100,
        transactions: capturedPayments.filter((payment) => payment.currency === "USD").length,
      },
    };

    return NextResponse.json({
      institutions,
      mentors,
      lifecycle,
      payments: payments.slice(0, 500),
      paymentHistoryAvailable: true,
      paymentRecordsReturned: payments.length,
      paymentRecordsLimit: 500,
      revenue,
      refundTrackingAvailable: false,
    });
  } catch (error) {
    console.error("Subscriptions fetch failed:", error);
    return NextResponse.json(
      { error: "Unable to fetch subscription information." },
      { status: 500 }
    );
  }
}
