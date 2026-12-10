import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAdminOrEmployee } from "@/lib/employee-auth";
import { Timestamp } from "firebase-admin/firestore";

function toISO(value: unknown): string | null {
  return value instanceof Timestamp ? value.toDate().toISOString() : null;
}

export async function GET(request: Request) {
  try {
    await verifyAdminOrEmployee(request, "institutions");

    const snapshot = await adminDb.collection("users").get();
    const now = Date.now();

    const institutions = snapshot.docs
      .map((doc) => {
        const data = doc.data();

        if ((data.activeRole || data.role) !== "institution") return null;

        const trialStartedAt = toISO(data.institutionTrialStartedAt);
        const trialEndsAt = toISO(data.institutionTrialEndsAt);
        const subscriptionStartsAt = toISO(data.institutionSubscriptionStartsAt);
        const subscriptionEndsAt = toISO(data.institutionSubscriptionEndsAt);

        const trialActive = trialEndsAt
          ? new Date(trialEndsAt).getTime() > now
          : false;

        const subscriptionActive =
          data.institutionSubscriptionStatus === "active" &&
          subscriptionStartsAt !== null &&
          subscriptionEndsAt !== null &&
          new Date(subscriptionStartsAt).getTime() <= now &&
          new Date(subscriptionEndsAt).getTime() > now;

        const accessAllowed = trialActive || subscriptionActive;

        return {
          id: doc.id,
          fullName: data.fullName ?? "",
          email: data.email ?? "",
          phone: data.phone ?? "",
          country: data.country ?? "",
          institutionType: data.institutionType ?? "",
          website: data.website ?? "",
          bio: data.bio ?? "",
          onboardingCompleted: data.onboardingCompleted ?? false,
          createdAt: toISO(data.createdAt),
          trialStartedAt,
          trialEndsAt,
          trialActive,
          trialRemainingMs: trialEndsAt
            ? Math.max(0, new Date(trialEndsAt).getTime() - now)
            : null,
          subscriptionStatus: data.institutionSubscriptionStatus ?? "none",
          subscriptionPlan: data.institutionSubscriptionPlan ?? null,
          subscriptionStartsAt,
          subscriptionEndsAt,
          subscriptionActive,
          accessAllowed,
          accessReason: accessAllowed
            ? subscriptionActive && !trialActive
              ? "subscription"
              : "trial"
            : trialEndsAt
              ? "trial_expired"
              : "trial_not_initialized",
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    institutions.sort((a, b) =>
      String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""))
    );

    return NextResponse.json({
      institutions,
      total: institutions.length,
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
