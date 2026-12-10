import { NextResponse } from "next/server";
import { adminDb, FieldValue } from "@/lib/firebase-admin";
import { verifyAdminOrEmployee } from "@/lib/employee-auth";


const COLLECTION = "announcements";
const AUDIENCES = ["everyone", "students", "mentors", "institutions"];
const STATUSES = ["draft", "published"];

async function authorize(request: Request) {
  try {
    return await verifyAdminOrEmployee(request, "announcements");
  } catch {
    return null;
  }
}

function toIso(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();

  const timestamp = value as { toDate?: () => Date };
  if (typeof timestamp.toDate === "function") {
    return timestamp.toDate().toISOString();
  }

  return null;
}

function serialize(doc: FirebaseFirestore.QueryDocumentSnapshot) {
  const data = doc.data();

  return {
    id: doc.id,
    title: data.title,
    message: data.message,
    audience: data.audience,
    status: data.status,
    publishAt: toIso(data.publishAt),
    expiresAt: toIso(data.expiresAt),
    publishedAt: toIso(data.publishedAt),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
    createdBy: data.createdBy,
  };
}

export async function GET(request: Request) {
  if (!(await authorize(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const snapshot = await adminDb.collection(COLLECTION).get();

    const announcements = snapshot.docs
      .map(serialize)
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));

    return NextResponse.json({ announcements });
  } catch (error) {
    console.error("Announcements fetch failed:", error);
    return NextResponse.json(
      { error: "Unable to fetch announcements." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const actor = await authorize(request);
  if (!actor) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    const title = String(body.title || "").trim();
    const message = String(body.message || "").trim();
    const audience = String(body.audience || "everyone").toLowerCase();
    const status = String(body.status || "draft").toLowerCase();

    if (!title || !message) {
      return NextResponse.json(
        { error: "Title and message are required." },
        { status: 400 }
      );
    }

    if (!AUDIENCES.includes(audience) || !STATUSES.includes(status)) {
      return NextResponse.json(
        { error: "Invalid audience or announcement status." },
        { status: 400 }
      );
    }

    const publishAt = body.publishAt ? new Date(body.publishAt) : null;
    const expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;

    if (
      (publishAt && Number.isNaN(publishAt.getTime())) ||
      (expiresAt && Number.isNaN(expiresAt.getTime()))
    ) {
      return NextResponse.json(
        { error: "Invalid publish or expiry date." },
        { status: 400 }
      );
    }

    if (publishAt && expiresAt && expiresAt <= publishAt) {
      return NextResponse.json(
        { error: "Expiry must be after the publish date." },
        { status: 400 }
      );
    }

    const now = new Date();

    const doc = await adminDb.collection(COLLECTION).add({
      title,
      message,
      audience,
      status,
      publishAt,
      expiresAt,
      publishedAt: status === "published" ? FieldValue.serverTimestamp() : null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      createdBy: "username" in actor ? actor.username : actor.email,
    });

    return NextResponse.json(
      { success: true, id: doc.id },
      { status: 201 }
    );
  } catch (error) {
    console.error("Announcement creation failed:", error);
    return NextResponse.json(
      { error: "Unable to create announcement." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  if (!(await authorize(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const id = String(body.id || "").trim();

    if (!id) {
      return NextResponse.json(
        { error: "Announcement ID is required." },
        { status: 400 }
      );
    }

    const ref = adminDb.collection(COLLECTION).doc(id);
    const snapshot = await ref.get();

    if (!snapshot.exists) {
      return NextResponse.json(
        { error: "Announcement not found." },
        { status: 404 }
      );
    }

    const updates: Record<string, unknown> = {
      updatedAt: FieldValue.serverTimestamp(),
    };

    if (body.title !== undefined) {
      const title = String(body.title).trim();
      if (!title) {
        return NextResponse.json({ error: "Title cannot be empty." }, { status: 400 });
      }
      updates.title = title;
    }

    if (body.message !== undefined) {
      const message = String(body.message).trim();
      if (!message) {
        return NextResponse.json({ error: "Message cannot be empty." }, { status: 400 });
      }
      updates.message = message;
    }

    if (body.audience !== undefined) {
      const audience = String(body.audience).toLowerCase();
      if (!AUDIENCES.includes(audience)) {
        return NextResponse.json({ error: "Invalid audience." }, { status: 400 });
      }
      updates.audience = audience;
    }

    if (body.status !== undefined) {
      const status = String(body.status).toLowerCase();
      if (!STATUSES.includes(status)) {
        return NextResponse.json({ error: "Invalid status." }, { status: 400 });
      }
      updates.status = status;

      if (status === "published" && snapshot.data()?.status !== "published") {
        updates.publishedAt = FieldValue.serverTimestamp();
      }
    }

    for (const field of ["publishAt", "expiresAt"] as const) {
      if (body[field] !== undefined) {
        const date = body[field] ? new Date(body[field]) : null;

        if (date && Number.isNaN(date.getTime())) {
          return NextResponse.json(
            { error: `Invalid ${field} date.` },
            { status: 400 }
          );
        }

        updates[field] = date;
      }
    }

    await ref.update(updates);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Announcement update failed:", error);
    return NextResponse.json(
      { error: "Unable to update announcement." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  if (!(await authorize(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await request.json();
    const announcementId = String(id || "").trim();

    if (!announcementId) {
      return NextResponse.json(
        { error: "Announcement ID is required." },
        { status: 400 }
      );
    }

    const ref = adminDb.collection(COLLECTION).doc(announcementId);
    const snapshot = await ref.get();

    if (!snapshot.exists) {
      return NextResponse.json(
        { error: "Announcement not found." },
        { status: 404 }
      );
    }

    await ref.delete();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Announcement deletion failed:", error);
    return NextResponse.json(
      { error: "Unable to delete announcement." },
      { status: 500 }
    );
  }
}
