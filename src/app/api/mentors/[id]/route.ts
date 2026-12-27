import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAdminOrEmployee } from "@/lib/employee-auth";
import { Timestamp } from "firebase-admin/firestore";

function toISO(value: unknown): string | null {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  return typeof value === "string" ? value : null;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await verifyAdminOrEmployee(request, "mentors");

    const { id } = await params;
    const doc = await adminDb.collection("users").doc(id).get();

    if (!doc.exists) {
      return NextResponse.json({ error: "Mentor not found" }, { status: 404 });
    }

    const data = doc.data()!;

    if ((data.activeRole || data.role) !== "mentor") {
      return NextResponse.json({ error: "This account is not a mentor" }, { status: 404 });
    }

    const now = Date.now();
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

    const mentor = {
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

    return NextResponse.json({ mentor });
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
