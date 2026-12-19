import {
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAdmin } from "@/lib/admin-auth";

export const EMPLOYEE_COOKIE = "gg_employee_session";
export const EMPLOYEE_COLLECTION = "adminEmployees";

export const EMPLOYEE_PERMISSIONS = [
  "overview",
  "students",
  "institutions",
  "opportunities",
  "mentors",
  "events",
  "subscriptions",
  "analytics",
  "announcements",
  "blogs",
] as const;

export type EmployeePermission =
  (typeof EMPLOYEE_PERMISSIONS)[number];

const SESSION_SECONDS = 60 * 60 * 12;

function secret() {
  const value = process.env.ADMIN_SESSION_SECRET;
  if (!value || value.length < 32) {
    throw new Error("Admin session secret is not configured.");
  }
  return value;
}

export function hashEmployeePassword(password: string) {
  if (password.length < 10 || password.length > 128) {
    throw new Error("Password must contain between 10 and 128 characters.");
  }

  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);

  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export function verifyEmployeePassword(
  password: string,
  storedHash: string
) {
  try {
    if (
      typeof password !== "string" ||
      password.length < 10 ||
      password.length > 128
    ) {
      return false;
    }

    const [saltHex, hashHex, extra] = storedHash.split(":");

    if (
      extra !== undefined ||
      !/^[0-9a-f]{32}$/i.test(saltHex || "") ||
      !/^[0-9a-f]{128}$/i.test(hashHex || "")
    ) {
      return false;
    }

    const expected = Buffer.from(hashHex, "hex");
    const actual = scryptSync(password, Buffer.from(saltHex, "hex"), 64);

    return timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

function sign(payload: string) {
  return createHmac("sha256", secret())
    .update(payload)
    .digest("base64url");
}

export function createEmployeeSession(employeeId: string) {
  const payload = Buffer.from(
    JSON.stringify({
      employeeId,
      purpose: "employee",
      exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS,
    })
  ).toString("base64url");

  return `${payload}.${sign(payload)}`;
}

export function getEmployeeCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
    maxAge: SESSION_SECONDS,
  };
}

export function clearEmployeeCookieOptions() {
  return {
    ...getEmployeeCookieOptions(),
    maxAge: 0,
  };
}

export async function verifyEmployee(request: Request) {
  const cookieHeader = request.headers.get("cookie") || "";
  const cookie = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${EMPLOYEE_COOKIE}=`));

  const token = cookie?.slice(EMPLOYEE_COOKIE.length + 1);
  if (!token) throw new Error("Employee authentication required.");

  const [payload, suppliedSignature] = token.split(".");
  if (!payload || !suppliedSignature) {
    throw new Error("Invalid employee session.");
  }

  const expectedSignature = sign(payload);
  const supplied = Buffer.from(suppliedSignature);
  const expected = Buffer.from(expectedSignature);

  if (
    supplied.length !== expected.length ||
    !timingSafeEqual(supplied, expected)
  ) {
    throw new Error("Invalid employee session.");
  }

  let data: { employeeId?: string; purpose?: string; exp?: number };

  try {
    data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    throw new Error("Invalid employee session.");
  }

  if (
    !data.employeeId ||
    data.purpose !== "employee" ||
    !data.exp ||
    data.exp < Math.floor(Date.now() / 1000)
  ) {
    throw new Error("Employee session expired.");
  }

  const snapshot = await adminDb
    .collection(EMPLOYEE_COLLECTION)
    .doc(data.employeeId)
    .get();

  if (!snapshot.exists) throw new Error("Employee account not found.");

  const employee = snapshot.data()!;

  if (employee.active !== true) {
    throw new Error("Employee account is disabled.");
  }

  const permissions = Array.isArray(employee.permissions)
    ? employee.permissions.filter((permission: string) =>
        EMPLOYEE_PERMISSIONS.includes(permission as EmployeePermission)
      )
    : [];

  return {
    id: snapshot.id,
    username: String(employee.username || ""),
    name: String(employee.name || ""),
    permissions: permissions as EmployeePermission[],
    role: "employee" as const,
  };
}

export async function verifyAdminOrEmployee(
  request: Request,
  permission: EmployeePermission | EmployeePermission[]
) {
  try {
    const admin = await verifyAdmin(request);
    return { ...admin, role: "super-admin" as const };
  } catch {
    const employee = await verifyEmployee(request);

    const requiredPermissions = Array.isArray(permission) ? permission : [permission];
    if (!requiredPermissions.some((item) => employee.permissions.includes(item))) {
      throw new Error("You do not have permission to access this section.");
    }

    return employee;
  }
}
