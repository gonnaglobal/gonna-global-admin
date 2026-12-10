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
    const snapshot = await adminDb.collection("users").get();
    const now = Date.now();

    const users = snapshot.docs.map((doc) => ({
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

    return NextResponse.json({
      institutions,
      mentors,
      payments: [],
      paymentHistoryAvailable: false,
    });
  } catch (error) {
    console.error("Subscriptions fetch failed:", error);
    return NextResponse.json(
      { error: "Unable to fetch subscription information." },
      { status: 500 }
    );
  }
}
