import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAdminOrEmployee } from "@/lib/employee-auth";

export async function GET(request: Request) {
  try {
    await verifyAdminOrEmployee(request, "subscriptions");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const snapshot = await adminDb.collection("users").get();

    const students = snapshot.docs
      .map((doc) => {
        const data = doc.data();
        const roles = Array.isArray(data.roles) ? data.roles : [];

        const isStudent =
          (data.activeRole === "user" ||
            (!data.activeRole && data.role === "user")) &&
          !roles.includes("mentor") &&
          !roles.includes("institution");

        if (!isStudent) return null;

        return {
          id: doc.id,
          name: data.fullName ?? data.displayName ?? "Unnamed student",
          email: data.email ?? "",
          country: data.homeCountry ?? data.country ?? "",
          plan:
            String(data.studentProStatus ?? "").toLowerCase() === "active"
              ? "Pro"
              : "Basic",
          createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? null,
        };
      })
      .filter((student) => student !== null);

    students.sort((a, b) =>
      String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""))
    );

    return NextResponse.json({ students, total: students.length });
  } catch {
    return NextResponse.json(
      { error: "Unable to load student records." },
      { status: 500 }
    );
  }
}
