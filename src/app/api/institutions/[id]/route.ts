import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAdminOrEmployee } from "@/lib/employee-auth";
import { Timestamp } from "firebase-admin/firestore";

function toISO(value: any): string | null {
  if (!value) return null;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  return typeof value === "string" ? value : null;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await verifyAdminOrEmployee(request, "institutions");

    const { id } = await params;
    const institutionDoc = await adminDb.collection("users").doc(id).get();

    if (!institutionDoc.exists) {
      return NextResponse.json({ error: "Institution not found" }, { status: 404 });
    }

    const data = institutionDoc.data()!;

    if ((data.activeRole || data.role) !== "institution") {
      return NextResponse.json({ error: "Institution not found" }, { status: 404 });
    }

    const [opportunitySnapshot, applicationSnapshot] = await Promise.all([
      adminDb.collection("opportunities").where("createdBy", "==", id).get(),
      adminDb.collection("applications").where("recruiterId", "==", id).get(),
    ]);

    const opportunities = opportunitySnapshot.docs.map((doc) => {
      const item = doc.data();
      return {
        id: doc.id,
        title: item.title ?? item.name ?? "Untitled opportunity",
        organization: item.organization ?? "",
        description: item.description ?? "",
        type: item.type ?? "",
        mode: item.mode ?? "",
        location: item.location ?? "",
        deadline: item.deadline ?? null,
        funding: item.funding ?? "",
        status: item.status ?? "",
        createdAt: toISO(item.createdAt),
      };
    });

    const opportunityMap = new Map(opportunities.map((item) => [item.id, item]));

    const ownedApplications = applicationSnapshot.docs
      .map((doc) => ({ id: doc.id, ...doc.data() }))
      .filter((item: any) =>
        typeof item.opportunityId === "string" &&
        opportunityMap.has(item.opportunityId) &&
        typeof item.userId === "string"
      );

    const applications = await Promise.all(
      ownedApplications.map(async (item: any) => {
        const applicantDoc = await adminDb.collection("users").doc(item.userId).get();
        const applicant = applicantDoc.exists ? applicantDoc.data()! : {};

        return {
          id: item.id,
          userId: item.userId,
          applicantName: applicant.fullName ?? applicant.displayName ?? applicant.name ?? "Applicant",
          applicantEmail: applicant.email ?? "",
          opportunityId: item.opportunityId,
          opportunityTitle: opportunityMap.get(item.opportunityId)?.title ?? "Opportunity",
          status: item.status ?? "Applied",
          appliedAt: toISO(item.appliedAt) ?? toISO(item.createdAt),
        };
      })
    );

    applications.sort((a, b) =>
      String(b.appliedAt ?? "").localeCompare(String(a.appliedAt ?? ""))
    );

    const now = Date.now();
    const trialStartedAt = toISO(data.institutionTrialStartedAt);
    const trialEndsAt = toISO(data.institutionTrialEndsAt);
    const subscriptionStartsAt = toISO(data.institutionSubscriptionStartsAt);
    const subscriptionEndsAt = toISO(data.institutionSubscriptionEndsAt);

    const trialActive = !!trialEndsAt && new Date(trialEndsAt).getTime() > now;
    const subscriptionActive =
      data.institutionSubscriptionStatus === "active" &&
      !!subscriptionStartsAt &&
      !!subscriptionEndsAt &&
      new Date(subscriptionStartsAt).getTime() <= now &&
      new Date(subscriptionEndsAt).getTime() > now;

    const institution = {
      id: institutionDoc.id,
      fullName: data.fullName ?? "",
      email: data.email ?? "",
      phone: data.phone ?? "",
      country: data.country ?? "",
      institutionType: data.institutionType ?? "",
      website: data.website ?? "",
      bio: data.bio ?? "",
      onboardingCompleted: data.onboardingCompleted ?? false,
      createdAt: toISO(data.createdAt),
      updatedAt: toISO(data.updatedAt),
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
      accessAllowed: trialActive || subscriptionActive,
      accessReason: trialActive || subscriptionActive
        ? subscriptionActive && !trialActive ? "subscription" : "trial"
        : trialEndsAt ? "trial_expired" : "trial_not_initialized",
    };

    return NextResponse.json({
      institution,
      opportunities,
      applications,
      stats: {
        totalOpportunities: opportunities.length,
        activeOpportunities: opportunities.filter((item) => item.status === "active").length,
        archivedOpportunities: opportunities.filter((item) => item.status === "archived").length,
        totalApplications: applications.length,
        applied: applications.filter((item) => item.status === "Applied").length,
        reviewing: applications.filter((item) => item.status === "Reviewing").length,
        approved: applications.filter((item) => item.status === "Approved").length,
        rejected: applications.filter((item) => item.status === "Rejected").length,
      },
      payments: {
        available: false,
        message: "Verified institution payment transaction records are not available in the connected data source.",
      },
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
