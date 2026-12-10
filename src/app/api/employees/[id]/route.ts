import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAdmin } from "@/lib/admin-auth";
import {
  EMPLOYEE_COLLECTION,
  EMPLOYEE_PERMISSIONS,
  hashEmployeePassword,
  type EmployeePermission,
} from "@/lib/employee-auth";

type Context = { params: Promise<{ id: string }> };

const USERNAME_PATTERN = /^[a-z0-9._-]{3,30}$/;

export async function PATCH(request: Request, { params }: Context) {
  try {
    await verifyAdmin(request);

    const { id } = await params;
    const body = await request.json();
    const employeeRef = adminDb.collection(EMPLOYEE_COLLECTION).doc(id);
    const usernameRef = adminDb.collection("adminEmployeeUsernames");

    const name = String(body.name || "").trim();
    const username = String(body.username || "").trim().toLowerCase();
    const password = body.password === undefined ? "" : String(body.password);
    const active = body.active;
    const requestedPermissions: unknown = body.permissions;

    if (name.length < 2 || name.length > 80) {
      return NextResponse.json({ error: "Enter a valid employee name." }, { status: 400 });
    }

    if (!USERNAME_PATTERN.test(username)) {
      return NextResponse.json({ error: "Enter a valid username." }, { status: 400 });
    }

    if (typeof active !== "boolean") {
      return NextResponse.json({ error: "Account status is required." }, { status: 400 });
    }

    if (!Array.isArray(requestedPermissions)) {
      return NextResponse.json({ error: "Permissions must be an array." }, { status: 400 });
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
      return NextResponse.json({ error: "Select at least one valid permission." }, { status: 400 });
    }

    let passwordHash: string | undefined;

    if (password) {
      try {
        passwordHash = hashEmployeePassword(password);
      } catch (error) {
        return NextResponse.json(
          { error: error instanceof Error ? error.message : "Invalid password." },
          { status: 400 }
        );
      }
    }

    await adminDb.runTransaction(async (transaction) => {
      const current = await transaction.get(employeeRef);

      if (!current.exists) {
        throw new Error("EMPLOYEE_NOT_FOUND");
      }

      const oldUsername = String(current.data()?.username || "");
      const newUsernameRef = usernameRef.doc(username);
      const oldUsernameRef = usernameRef.doc(oldUsername);

      if (oldUsername !== username) {
        const existing = await transaction.get(newUsernameRef);

        if (existing.exists) {
          throw new Error("USERNAME_ALREADY_EXISTS");
        }

        transaction.delete(oldUsernameRef);
        transaction.create(newUsernameRef, {
          employeeId: id,
          createdAt: new Date(),
        });
      }

      const updates: Record<string, unknown> = {
        name,
        username,
        permissions,
        active,
        updatedAt: new Date(),
      };

      if (passwordHash) {
        updates.passwordHash = passwordHash;
        updates.passwordChangedAt = new Date();
      }

      transaction.update(employeeRef, updates);
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";

    if (message === "USERNAME_ALREADY_EXISTS") {
      return NextResponse.json({ error: "This username is already taken." }, { status: 409 });
    }

    if (message === "EMPLOYEE_NOT_FOUND") {
      return NextResponse.json({ error: "Employee not found." }, { status: 404 });
    }

    return NextResponse.json(
      { error: message || "Unable to update employee." },
      { status: 401 }
    );
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    await verifyAdmin(request);

    const { id } = await params;
    const employeeRef = adminDb.collection(EMPLOYEE_COLLECTION).doc(id);

    await employeeRef.update({
      active: false,
      updatedAt: new Date(),
      disabledAt: new Date(),
    });

    return NextResponse.json({ success: true, message: "Employee account disabled." });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to disable employee." },
      { status: 401 }
    );
  }
}
