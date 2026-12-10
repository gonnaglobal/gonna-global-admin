import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import {
  EMPLOYEE_COLLECTION,
  createEmployeeSession,
  getEmployeeCookieOptions,
  clearEmployeeCookieOptions,
  verifyEmployee,
  verifyEmployeePassword,
} from "@/lib/employee-auth";

export async function GET(request: Request) {
  try {
    const employee = await verifyEmployee(request);

    return NextResponse.json({
      authenticated: true,
      employee,
    });
  } catch {
    return NextResponse.json(
      { authenticated: false },
      { status: 401 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const username = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!username || !password) {
      return NextResponse.json(
        { error: "Username and password are required." },
        { status: 400 }
      );
    }

    const snapshot = await adminDb
      .collection(EMPLOYEE_COLLECTION)
      .where("username", "==", username)
      .limit(1)
      .get();

    if (snapshot.empty) {
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    const employeeDoc = snapshot.docs[0];
    const employee = employeeDoc.data();

    if (
      employee.active !== true ||
      !verifyEmployeePassword(password, String(employee.passwordHash || ""))
    ) {
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    const token = createEmployeeSession(employeeDoc.id);

    const response = NextResponse.json({
      success: true,
      employee: {
        id: employeeDoc.id,
        username: employee.username,
        name: employee.name,
        permissions: employee.permissions || [],
      },
    });

    response.cookies.set(
      "gg_employee_session",
      token,
      getEmployeeCookieOptions()
    );

    return response;
  } catch {
    return NextResponse.json(
      { error: "Unable to complete employee login." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.set(
    "gg_employee_session",
    "",
    clearEmployeeCookieOptions()
  );
  return response;
}
