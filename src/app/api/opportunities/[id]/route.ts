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
    await verifyAdminOrEmployee(request, "opportunities");
    const { id } = await params;

    const opportunityDoc = await adminDb.collection("opportunities").doc(id).get();

    if (!opportunityDoc.exists) {
      return NextResponse.json({ error: "Opportunity not found" }, { status: 404 });
    }

    const data = opportunityDoc.data()!;

    const applicationSnapshot = await adminDb
      .collection("applications")
      .where("opportunityId", "==", id)
      .get();

    const validApplications = applicationSnapshot.docs
      .map((doc): {
        id: string;
        userId?: string;
        status?: string;
        appliedAt?: unknown;
        createdAt?: unknown;
      } => {
        const item = doc.data();
        return {
          id: doc.id,
          userId: item.userId,
          status: item.status,
          appliedAt: item.appliedAt,
          createdAt: item.createdAt,
        };
      })
      .filter((item) => typeof item.userId === "string");

    const applications = await Promise.all(
      validApplications.map(async (item) => {
        const applicantDoc = await adminDb.collection("users").doc(item.userId as string).get();
        const applicant = applicantDoc.exists ? applicantDoc.data()! : {};

        return {
          id: item.id,
          userId: item.userId,
          applicantName: applicant.fullName ?? applicant.displayName ?? applicant.name ?? "Applicant",
          applicantEmail: applicant.email ?? "",
          applicantPhone: applicant.phoneNumber ?? applicant.phone ?? "",
          status: item.status ?? "Applied",
          appliedAt: toISO(item.appliedAt) ?? toISO(item.createdAt),
        };
      })
    );

    applications.sort((a, b) =>
      String(b.appliedAt ?? "").localeCompare(String(a.appliedAt ?? ""))
    );

    const opportunity = {
      id: opportunityDoc.id,
      title: data.title ?? data.name ?? "Untitled opportunity",
      organization: data.organization ?? "",
      description: data.description ?? "",
      posterUrl: data.posterUrl ?? "",
      location: data.location ?? "",
      eligibility: data.eligibility ?? "",
      responsibilities: data.responsibilities ?? "",
      type: data.type ?? "",
      mode: data.mode ?? "",
      deadline: data.deadline ?? "",
      funding: data.funding ?? "",
      careerDomain: data.careerDomain ?? "",
      deadlineType: data.deadlineType ?? "",
      benefits: data.benefits ?? "",
      applicationLink: data.applicationLink ?? "",
      locationRegion: data.locationRegion ?? "",
      experienceLevel: data.experienceLevel ?? "",
      status: data.status ?? "",
      postedByType: data.postedByType ?? "",
      postedByLabel: data.postedByLabel ?? "",
      createdBy: data.createdBy ?? "",
      createdAt: toISO(data.createdAt),
      updatedAt: toISO(data.updatedAt),
      archivedAt: toISO(data.archivedAt),
    };

    return NextResponse.json({
      opportunity,
      applications,
      stats: {
        totalApplications: applications.length,
        applied: applications.filter((item) => item.status === "Applied").length,
        reviewing: applications.filter((item) => item.status === "Reviewing").length,
        approved: applications.filter((item) => item.status === "Approved").length,
        rejected: applications.filter((item) => item.status === "Rejected").length,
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
