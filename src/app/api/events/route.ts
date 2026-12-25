import { NextResponse } from "next/server";
import { adminDb, FieldValue } from "@/lib/firebase-admin";
import { verifyAdminOrEmployee } from "@/lib/employee-auth";

function fail(error: unknown) {
  const message = error instanceof Error ? error.message : "Request failed";
  const status =
    message.includes("Authentication") ||
    message.includes("session") ||
    message.includes("authorized")
      ? 401
      : 500;

  return NextResponse.json({ error: message }, { status });
}

const eventFields = [
  "title",
  "organization",
  "description",
  "posterUrl",
  "location",
  "mode",
  "deadline",
  "eventDate",
  "startTime",
  "endTime",
  "eligibility",
  "responsibilities",
  "benefits",
  "applicationLink",
  "locationRegion",
  "funding",
  "careerDomain",
  "deadlineType",
  "experienceLevel",
  "status",
];

export async function GET(request: Request) {
  try {
    await verifyAdminOrEmployee(request, "events");

    const snapshot = await adminDb.collection("events").get();

    const events = snapshot.docs
      .map((doc) => {
        const data = doc.data();
        const type = String(data.type || data.category || "").toLowerCase();

        if (type !== "event" && type !== "events") return null;

        return {
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? null,
          updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() ?? null,
        };
      })
      .filter((event) => event !== null);

    events.sort((a, b) =>
      String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""))
    );

    return NextResponse.json({ events, total: events.length });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: Request) {
  try {
    await verifyAdminOrEmployee(request, "events");

    const body = await request.json();

    for (const field of ["title", "organization", "description", "mode"]) {
      if (!String(body[field] ?? "").trim()) {
        return NextResponse.json(
          { error: `${field} is required` },
          { status: 400 }
        );
      }
    }

    const data: Record<string, unknown> = {};

    for (const field of eventFields) {
      if (field === "status") {
        data.status = body.status === "draft" ? "draft" : "active";
      } else if (field !== "type" && field in body) {
        data[field] = String(body[field] ?? "").trim();
      }
    }

    data.type = "event";
    data.category = "Events";
    data.createdBy = "local-admin";
    data.postedByType = "admin";
    data.postedByLabel = "Admin";
    data.archivedAt = null;
    data.createdAt = FieldValue.serverTimestamp();
    data.updatedAt = FieldValue.serverTimestamp();

    const ref = await adminDb.collection("events").add(data);

    return NextResponse.json({ success: true, id: ref.id });
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(request: Request) {
  try {
    await verifyAdminOrEmployee(request, "events");

    const body = await request.json();
    const id = String(body.id ?? "").trim();

    if (!id) {
      return NextResponse.json(
        { error: "Missing event ID" },
        { status: 400 }
      );
    }

    const ref = adminDb.collection("events").doc(id);
    const snapshot = await ref.get();

    if (!snapshot.exists) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const existing = snapshot.data()!;
    const existingType = String(
      existing.type || existing.category || ""
    ).toLowerCase();

    if (existingType !== "event" && existingType !== "events") {
      return NextResponse.json(
        { error: "This record is not an event" },
        { status: 403 }
      );
    }

    const updates: Record<string, unknown> = {};

    for (const field of eventFields) {
      if (field in body) {
        updates[field] =
          field === "status"
            ? body.status
            : String(body[field] ?? "").trim();
      }
    }

    updates.type = "event";
    updates.category = "Events";
    updates.updatedAt = FieldValue.serverTimestamp();
    updates.postedByType = "admin";
    updates.postedByLabel = "Admin";

    await ref.update(updates);

    return NextResponse.json({ success: true });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request: Request) {
  try {
    await verifyAdminOrEmployee(request, "events");

    const id = new URL(request.url).searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { error: "Missing event ID" },
        { status: 400 }
      );
    }

    const ref = adminDb.collection("events").doc(id);
    const snapshot = await ref.get();

    if (!snapshot.exists) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const existing = snapshot.data()!;
    const existingType = String(
      existing.type || existing.category || ""
    ).toLowerCase();

    if (existingType !== "event" && existingType !== "events") {
      return NextResponse.json(
        { error: "This record is not an event" },
        { status: 403 }
      );
    }

    await ref.delete();

    return NextResponse.json({ success: true });
  } catch (error) {
    return fail(error);
  }
}
