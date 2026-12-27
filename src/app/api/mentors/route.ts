import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAdminOrEmployee } from "@/lib/employee-auth";
import { Timestamp } from "firebase-admin/firestore";

function toISO(value: unknown): string | null {
  return value instanceof Timestamp ? value.toDate().toISOString() : null;
}

export async function GET(request: Request) {
  try {
    await verifyAdminOrEmployee(request, "mentors");

    const snapshot = await adminDb.collection("users").get();
    const now = Date.now();

    const mentors = snapshot.docs
      .map((doc) => {
        const data = doc.data();

        if ((data.activeRole || data.role) !== "mentor") return null;

        const trialStartedAt = toISO(data.mentorTrialStartedAt);
        const trialEndsAt = toISO(data.mentorTrialEndsAt);

        const trialActive = trialEndsAt
          ? new Date(trialEndsAt).getTime() > now
          : false;

        const subscriptionStartsAt = toISO(data.mentorSubscriptionStartsAt);
        const subscriptionEndsAt = toISO(data.mentorSubscriptionEndsAt);

        const subscriptionActive =
          data.mentorSubscriptionStatus === "active" &&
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
          expertise: data.expertise ?? "",
          experience: data.experience ?? "",
          linkedin: data.linkedin ?? "",
          onboardingCompleted: data.onboardingCompleted ?? false,
          createdAt: toISO(data.createdAt),
          trialStartedAt,
          trialEndsAt,
          trialActive,
          trialRemainingMs: trialEndsAt
            ? Math.max(0, new Date(trialEndsAt).getTime() - now)
            : null,
          subscriptionStatus: data.mentorSubscriptionStatus ?? "none",
          subscriptionPlan: data.mentorSubscriptionPlan ?? null,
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

    mentors.sort((a, b) =>
      String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""))
    );

    return NextResponse.json({
      mentors,
      total: mentors.length,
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
