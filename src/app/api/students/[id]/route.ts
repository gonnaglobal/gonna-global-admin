import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAdminOrEmployee } from "@/lib/employee-auth";

function toDate(value: any) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  return typeof value === "string" ? value : null;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await verifyAdminOrEmployee(request, "students");
    const { id } = await params;

    if (!id || id.includes("/")) {
      return NextResponse.json({ error: "Invalid student ID" }, { status: 400 });
    }

    const studentDoc = await adminDb.collection("users").doc(id).get();

    if (!studentDoc.exists) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    const data = studentDoc.data()!;
    const roles = Array.isArray(data.roles) ? data.roles : [];
    const isStudent =
      (data.activeRole === "user" || (!data.activeRole && data.role === "user")) &&
      !roles.includes("mentor") &&
      !roles.includes("institution");

    if (!isStudent) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    const [applicationsSnap, savedSnap, viewedSnap] = await Promise.all([
      adminDb.collection("applications").where("userId", "==", id).get(),
      adminDb.collection("savedOpportunities").where("userId", "==", id).get(),
      adminDb.collection("recentlyViewedOpportunities").where("userId", "==", id).get(),
    ]);

    const activityItems = [
      ...applicationsSnap.docs.map((doc) => {
        const item = doc.data();
        return {
          id: doc.id,
          type: "application",
          opportunityId: item.opportunityId ?? null,
          date: toDate(item.createdAt) ?? toDate(item.appliedAt) ?? toDate(item.updatedAt),
          status: item.status ?? null,
        };
      }),
      ...savedSnap.docs.map((doc) => {
        const item = doc.data();
        return {
          id: doc.id,
          type: "saved",
          opportunityId: item.opportunityId ?? (doc.id.startsWith(id + "_") ? doc.id.slice(id.length + 1) : null),
          date: toDate(item.createdAt) ?? toDate(item.savedAt),
        };
      }),
      ...viewedSnap.docs.map((doc) => {
        const item = doc.data();
        return {
          id: doc.id,
          type: "viewed",
          opportunityId: item.opportunityId ?? null,
          date: toDate(item.viewedAt) ?? toDate(item.createdAt),
        };
      }),
    ];

    const opportunityIds = [...new Set(activityItems.map((item) => item.opportunityId).filter((value): value is string => typeof value === "string" && value.length > 0))];

    const opportunityDocs = await Promise.all(
      opportunityIds.map((opportunityId) => adminDb.collection("opportunities").doc(opportunityId).get())
    );

    const opportunityMap = new Map(
      opportunityDocs.filter((doc) => doc.exists).map((doc) => {
        const opportunity = doc.data()!;
        return [doc.id, {
          title: opportunity.title ?? opportunity.name ?? "Untitled opportunity",
          organization: opportunity.organization ?? opportunity.company ?? opportunity.university ?? "Opportunity",
          type: opportunity.type ?? null,
        }];
      })
    );

    const activity = activityItems.map((item) => ({
      ...item,
      opportunity: item.opportunityId ? opportunityMap.get(item.opportunityId) ?? null : null,
    })).sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")));

    const education = Array.isArray(data.education) ? data.education : [];
    const interests = Array.isArray(data.interests) ? data.interests : [];
    const skills = Array.isArray(data.skills) ? data.skills : [];
    const languages = Array.isArray(data.languages) ? data.languages : [];
    const studentProStatus = String(data.studentProStatus ?? "").toLowerCase();

    return NextResponse.json({
      student: {
        id: studentDoc.id,
        fullName: data.fullName ?? data.displayName ?? "",
        email: data.email ?? "",
        phone: data.phoneNumber ?? data.phone ?? "",
        country: data.homeCountry ?? data.country ?? "",
        gender: data.gender ?? "",
        dateOfBirth: toDate(data.dateOfBirth) ?? data.dateOfBirth ?? null,
        aboutMe: data.aboutMe ?? "",
        education,
        interests,
        skills,
        languages,
        careerGoals: data.careerGoals ?? [],
        resumeAvailable: Boolean(data.resumeURL || data.resumeUrl || data.resume),
        socialLinks: data.socialLinks ?? {},
        plan: studentProStatus === "active" ? "Pro" : "Basic",
        studentProStatus: data.studentProStatus ?? "inactive",
        studentSubscriptionStatus: data.studentSubscriptionStatus ?? null,
        subscriptionStatus: data.subscriptionStatus ?? null,
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      },
      activity: {
        applications: applicationsSnap.size,
        saved: savedSnap.size,
        viewed: viewedSnap.size,
        recent: activity.slice(0, 50),
      },
      payments: {
        available: false,
        purchaseCount: null,
        totalPaid: null,
        history: [],
        message: "No verified student payment records are available in the current data source.",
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
