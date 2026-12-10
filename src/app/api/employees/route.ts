import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAdmin } from "@/lib/admin-auth";
import {
  EMPLOYEE_COLLECTION,
  EMPLOYEE_PERMISSIONS,
  hashEmployeePassword,
  type EmployeePermission,
} from "@/lib/employee-auth";

const USERNAME_PATTERN = /^[a-z0-9._-]{3,30}$/;

export async function GET(request: Request) {
  try {
    await verifyAdmin(request);

    const snapshot = await adminDb
      .collection(EMPLOYEE_COLLECTION)
      .orderBy("createdAt", "desc")
      .get();

    const employees = snapshot.docs.map((doc) => {
      const data = doc.data();

      return {
        id: doc.id,
        username: data.username,
        name: data.name,
        active: data.active === true,
        permissions: data.permissions || [],
        createdAt: data.createdAt?.toDate?.()?.toISOString() || null,
      };
    });

    return NextResponse.json({ success: true, employees });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to load employees." },
      { status: 401 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await verifyAdmin(request);

    const body = await request.json();
    const name = String(body.name || "").trim();
    const username = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");
    const requestedPermissions: unknown = body.permissions;

    if (name.length < 2 || name.length > 80) {
      return NextResponse.json(
        { error: "Enter an employee name between 2 and 80 characters." },
        { status: 400 }
      );
    }

    if (!USERNAME_PATTERN.test(username)) {
      return NextResponse.json(
        { error: "Username must be 3–30 characters using letters, numbers, dots, underscores or hyphens." },
        { status: 400 }
      );
    }

    if (!Array.isArray(requestedPermissions)) {
      return NextResponse.json(
        { error: "Select at least one valid permission." },
        { status: 400 }
      );
    }

    const permissions = [
      ...new Set(
        requestedPermissions.filter(
          (permission): permission is EmployeePermission =>
            typeof permission === "string" &&
            EMPLOYEE_PERMISSIONS.includes(permission as EmployeePermission)
        )
      ),
    ];

    if (permissions.length !== requestedPermissions.length || permissions.length === 0) {
      return NextResponse.json(
        { error: "Select at least one valid permission." },
        { status: 400 }
      );
    }

    let passwordHash: string;

    try {
      passwordHash = hashEmployeePassword(password);
    } catch (error) {
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Invalid password." },
        { status: 400 }
      );
    }

    const employeeRef = adminDb.collection(EMPLOYEE_COLLECTION).doc();
    const usernameRef = adminDb.collection("adminEmployeeUsernames").doc(username);

    await adminDb.runTransaction(async (transaction) => {
      const existingUsername = await transaction.get(usernameRef);

      if (existingUsername.exists) {
        throw new Error("USERNAME_ALREADY_EXISTS");
      }

      transaction.create(employeeRef, {
        name,
        username,
        passwordHash,
        permissions,
        active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      transaction.create(usernameRef, {
        employeeId: employeeRef.id,
        createdAt: new Date(),
      });
    });

    return NextResponse.json(
      {
        success: true,
        employee: {
          id: employeeRef.id,
          name,
          username,
          permissions,
          active: true,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Error && error.message === "USERNAME_ALREADY_EXISTS") {
      return NextResponse.json(
        { error: "This username is already taken." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to create employee." },
      { status: 401 }
    );
  }
}
