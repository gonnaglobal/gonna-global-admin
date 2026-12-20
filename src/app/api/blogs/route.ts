import { NextResponse } from "next/server";
import { adminDb, FieldValue } from "@/lib/firebase-admin";
import { verifyAdmin, } from "@/lib/admin-auth";
import { verifyAdminOrEmployee } from "@/lib/employee-auth";

function fail(error: unknown) {
  const message = error instanceof Error ? error.message : "Request failed";
  const status =
    message.toLowerCase().includes("authentication") ||
    message.toLowerCase().includes("session") ||
    message.toLowerCase().includes("authorized")
      ? 401
      : 500;

  return NextResponse.json({ error: message }, { status });
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function serialize(doc: FirebaseFirestore.QueryDocumentSnapshot) {
  const data = doc.data();

  return {
    id: doc.id,
    ...data,
    createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? null,
    updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() ?? null,
    publishedAt: data.publishedAt?.toDate?.()?.toISOString?.() ?? null,
  };
}

export async function GET(request: Request) {
  try {
    await verifyAdminOrEmployee(request, "blogs");

    const snapshot = await adminDb.collection("blogs").get();

    const blogs = snapshot.docs
      .map(serialize)
      .sort((a, b) =>
        String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? ""))
      );

    return NextResponse.json({ blogs, total: blogs.length });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: Request) {
  try {
    await verifyAdminOrEmployee(request, "blogs");

    const body = await request.json();

    const title = String(body.title ?? "").trim();
    const excerpt = String(body.excerpt ?? "").trim();
    const content = Array.isArray(body.content)
      ? body.content.filter((item: unknown) => typeof item === "string")
      : [];

    if (!title || !excerpt || content.length === 0) {
      return NextResponse.json(
        { error: "Title, excerpt and article content are required." },
        { status: 400 }
      );
    }

    const slug = slugify(String(body.slug || title));

    if (!slug) {
      return NextResponse.json({ error: "A valid slug is required." }, { status: 400 });
    }

    const duplicate = await adminDb
      .collection("blogs")
      .where("slug", "==", slug)
      .limit(1)
      .get();

    if (!duplicate.empty) {
      return NextResponse.json({ error: "This article slug already exists." }, { status: 409 });
    }

    const status = body.status === "published" ? "published" : "draft";

    const data = {
      title,
      slug,
      excerpt,
      content,
      category: String(body.category ?? "General").trim(),
      author: String(body.author ?? "Gonn'a Global").trim(),
      readTime: String(body.readTime ?? "").trim(),
      coverImage: String(body.coverImage ?? "").trim(),
      tags: Array.isArray(body.tags)
        ? body.tags.filter((tag: unknown) => typeof tag === "string")
        : [],
      status,
      editorChoice: false,
      publishedAt: status === "published" ? FieldValue.serverTimestamp() : null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    const ref = await adminDb.collection("blogs").add(data);

    return NextResponse.json({ success: true, id: ref.id });
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();

    if (body.action === "editor-choice") {
      await verifyAdmin(request);

      const id = String(body.id ?? "").trim();
      if (!id) {
        return NextResponse.json({ error: "Missing article ID." }, { status: 400 });
      }

      const selectedRef = adminDb.collection("blogs").doc(id);
      const selected = await selectedRef.get();

      if (!selected.exists || selected.data()?.status !== "published") {
        return NextResponse.json(
          { error: "Only published articles can be Editor's Choice." },
          { status: 400 }
        );
      }

      const shouldSelect = selected.data()?.editorChoice !== true;

      await adminDb.runTransaction(async (transaction) => {
        const allBlogs = await transaction.get(adminDb.collection("blogs"));

        allBlogs.docs.forEach((doc) => {
          transaction.update(doc.ref, {
            editorChoice: shouldSelect && doc.id === id,
            updatedAt: FieldValue.serverTimestamp(),
          });
        });
      });

      return NextResponse.json({ success: true });
    }

    await verifyAdminOrEmployee(request, "blogs");

    const id = String(body.id ?? "").trim();
    if (!id) {
      return NextResponse.json({ error: "Missing article ID." }, { status: 400 });
    }

    const ref = adminDb.collection("blogs").doc(id);
    const snapshot = await ref.get();

    if (!snapshot.exists) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }

    const existing = snapshot.data()!;
    const updates: Record<string, unknown> = {};

    if ("slug" in body) {
      const slug = slugify(String(body.slug ?? ""));
      if (!slug) {
        return NextResponse.json({ error: "A valid slug is required." }, { status: 400 });
      }

      const duplicate = await adminDb.collection("blogs")
        .where("slug", "==", slug)
        .limit(2)
        .get();

      if (duplicate.docs.some((doc) => doc.id !== id)) {
        return NextResponse.json({ error: "This article slug already exists." }, { status: 409 });
      }

      updates.slug = slug;
    }

    for (const field of [
      "title",
      "excerpt",
      "category",
      "author",
      "readTime",
      "coverImage",
    ]) {
      if (field in body) updates[field] = String(body[field] ?? "").trim();
    }

    if ("content" in body) {
      if (!Array.isArray(body.content) || body.content.some((item: unknown) => typeof item !== "string")) {
        return NextResponse.json({ error: "Article content must be an array of paragraphs." }, { status: 400 });
      }
      updates.content = body.content;
    }

    if ("tags" in body) {
      updates.tags = Array.isArray(body.tags)
        ? body.tags.filter((tag: unknown) => typeof tag === "string")
        : [];
    }

    if ("status" in body) {
      const status = body.status === "published" ? "published" : "draft";
      updates.status = status;

      if (status === "published" && !existing.publishedAt) {
        updates.publishedAt = FieldValue.serverTimestamp();
      }

      if (status === "draft") {
        updates.publishedAt = null;
        updates.editorChoice = false;
      }
    }

    updates.updatedAt = FieldValue.serverTimestamp();

    await ref.update(updates);

    return NextResponse.json({ success: true });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request: Request) {
  try {
    await verifyAdminOrEmployee(request, "blogs");

    const id = new URL(request.url).searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing article ID." }, { status: 400 });
    }

    const ref = adminDb.collection("blogs").doc(id);
    const snapshot = await ref.get();

    if (!snapshot.exists) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }

    await ref.delete();

    return NextResponse.json({ success: true });
  } catch (error) {
    return fail(error);
  }
}
