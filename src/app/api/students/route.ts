import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAdminOrEmployee } from "@/lib/employee-auth";

export async function GET(request: Request) {
  try {
    await verifyAdminOrEmployee(request, "students");

    const snapshot = await adminDb.collection("users").get();

    const students = snapshot.docs
      .map((doc) => {
        const data = doc.data();
        const roles = Array.isArray(data.roles) ? data.roles : [];

        const education = Array.isArray(data.education) ? data.education : [];
        const interests = Array.isArray(data.interests) ? data.interests : [];
        const languages = Array.isArray(data.languages) ? data.languages : [];
        const skills = Array.isArray(data.skills) ? data.skills : [];

        const basicInformationComplete = Boolean(
          (data.fullName || data.displayName) &&
          String(data.aboutMe ?? "").trim() &&
          String(data.homeCountry ?? data.country ?? "").trim() &&
          String(data.gender ?? "").trim() &&
          String(data.phoneNumber ?? data.phone ?? "").trim()
        );

        const educationComplete = education.some(
          (item: Record<string, unknown>) =>
            Boolean(
              String(item?.institution ?? "").trim() &&
              String(item?.degree ?? "").trim()
            )
        );

        const interestsComplete = interests.length >= 3;
        const languagesComplete = languages.length >= 2;
        const skillsComplete = skills.length > 0;
        const resumeComplete = Boolean(
          data.resumeURL || data.resumeUrl || data.resume
        );

        const completedSections = [
          basicInformationComplete,
          educationComplete,
          interestsComplete,
          languagesComplete,
          skillsComplete,
          resumeComplete,
        ].filter(Boolean).length;

        return {
          id: doc.id,
          fullName: data.fullName ?? data.displayName ?? "",
          email: data.email ?? "",
          phone: data.phoneNumber ?? data.phone ?? "",
          country: data.homeCountry ?? data.country ?? "",
          plan: String(data.studentProStatus ?? "").toLowerCase() === "active" ? "Pro" : "Basic",
          role: data.role ?? "",
          activeRole: data.activeRole ?? "",
          educationLevel: data.educationLevel ?? "",
          interests,
          onboardingCompleted: completedSections === 6,
          createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? null,
          isStudent:
            (data.activeRole === "user" ||
              (!data.activeRole && data.role === "user")) &&
            !roles.includes("mentor") &&
            !roles.includes("institution"),
        };
      })
      .filter((user) => user.isStudent)
      .map(({ isStudent, ...student }) => student);

    students.sort((a, b) =>
      String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""))
    );

    return NextResponse.json({
      students,
      total: students.length,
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
