import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { adminDb, FieldValue } from "@/lib/firebase-admin";
import { verifyAdmin } from "@/lib/admin-auth";


const ALLOWED_ROLES = ["student", "mentor", "institution"] as const;
type SpectatorRole = (typeof ALLOWED_ROLES)[number];

const TICKET_TTL_MS = 2 * 60 * 1000;

export async function POST(request: Request) {
  try {
    const admin = await verifyAdmin(request);

    const body = await request.json().catch(() => null);
    const role = body?.role;

    if (!ALLOWED_ROLES.includes(role as SpectatorRole)) {
      return NextResponse.json(
        { error: "Invalid spectator role." },
        { status: 400 }
      );
    }

    const ticket = randomBytes(32).toString("base64url");
    const ticketHash = createHash("sha256").update(ticket).digest("hex");
    const expiresAt = Date.now() + TICKET_TTL_MS;

    await adminDb.collection("spectatorTickets").doc(ticketHash).create({
      role,
      adminEmail: admin.email,
      purpose: "spectator-preview",
      createdAt: FieldValue.serverTimestamp(),
      expiresAt: Timestamp.fromMillis(expiresAt),
      consumedAt: null,
    });

    return NextResponse.json(
      {
        success: true,
        ticket,
        role,
        expiresAt: new Date(expiresAt).toISOString(),
      },
      {
        headers: {
          "Cache-Control": "no-store, private",
        },
      }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to launch preview.";

    const status =
      message.toLowerCase().includes("authentication") ||
      message.toLowerCase().includes("session") ||
      message.toLowerCase().includes("authorized")
        ? 401
        : 500;

    console.error("Spectator launch failed:", error);

    return NextResponse.json(
      { error: status === 401 ? "Admin authentication required." : "Unable to create spectator preview." },
      { status }
    );
  }
}
