"use client";

import { Suspense, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const navigation = [
  { label: "Overview", href: "/", icon: "⌂", permission: "overview" },
  { label: "Students", href: "/students", icon: "♙", permission: "students" },
  { label: "Institutions", href: "/institutions", icon: "▦", permission: "institutions" },
  { label: "Opportunities", href: "/opportunities", icon: "✦", permission: "opportunities" },
  { label: "Mentors", href: "/mentors", icon: "♧", permission: "mentors" },
  { label: "Events", href: "/events", icon: "▣", permission: "events" },
  { label: "Subscriptions & Payments", href: "/subscriptions", icon: "₹", permission: "subscriptions" },
  { label: "Analytics & Reports", href: "/analytics", icon: "▥", permission: "analytics" },
  { label: "Announcements", href: "/announcements", icon: "◉", permission: "announcements" },
  { label: "Employee Login Details", href: "/employee-login-details", icon: "▤", permission: "admin" },
  { label: "Spectator Mode", href: "/spectator-mode", icon: "◉", permission: "admin" },
  { label: "Settings", href: "/settings", icon: "⚙", permission: "admin" },
];

type Role = "super-admin" | "employee";

function AdminShellContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [role, setRole] = useState<Role>("super-admin");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loginMode, setLoginMode] = useState<"admin" | "employee">("admin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNavigation = useMemo(
    () => role === "super-admin"
      ? navigation
      : navigation.filter(
          (item) => item.permission !== "admin" && permissions.includes(item.permission)
        ),
    [role, permissions]
  );

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const adminResponse = await fetch("/api/admin/login", {
          credentials: "same-origin",
          cache: "no-store",
        });

        if (adminResponse.ok) {
          const result = await adminResponse.json();
          if (active) {
            setAuthenticated(true);
            setRole("super-admin");
            setEmail(result.email || "");
            setDisplayName("Administrator");
          }
          return;
        }

        const employeeResponse = await fetch("/api/employee/login", {
          credentials: "same-origin",
          cache: "no-store",
        });

        if (employeeResponse.ok) {
          const result = await employeeResponse.json();
          const employee = result.employee || result;

          if (active) {
            setAuthenticated(true);
            setRole("employee");
            setDisplayName(employee.name || employee.username || "Employee");
            setUsername(employee.username || "");
            setPermissions(Array.isArray(employee.permissions) ? employee.permissions : []);
          }
        }
      } catch {
        if (active) setAuthenticated(false);
      } finally {
        if (active) setChecking(false);
      }
    }

    void checkSession();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!authenticated || role !== "employee" || permissions.length === 0) return;

    const allowed = visibleNavigation.some((item) =>
      item.href === "/"
        ? pathname === "/"
        : pathname === item.href || pathname.startsWith(`${item.href}/`)
    );

    if (!allowed) router.replace(visibleNavigation[0]?.href || "/");
  }, [authenticated, role, permissions, pathname, router, visibleNavigation]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const isEmployee = loginMode === "employee";

      const response = await fetch(
        isEmployee ? "/api/employee/login" : "/api/admin/login",
        {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            isEmployee ? { username, password } : { email: username, password }
          ),
        }
      );

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Login failed.");

      if (isEmployee) {
        const employee = result.employee || result;
        const employeePermissions = Array.isArray(employee.permissions)
          ? employee.permissions
          : [];

        setRole("employee");
        setPermissions(employeePermissions);
        setDisplayName(employee.name || employee.username || "Employee");
        setUsername(employee.username || username);

        const firstPage = navigation.find(
          (item) => item.permission !== "admin" &&
            employeePermissions.includes(item.permission)
        );

        setAuthenticated(true);
        router.replace(firstPage?.href || "/");
      } else {
        setRole("super-admin");
        setPermissions([]);
        setEmail(result.email || username);
        setDisplayName("Administrator");
        setAuthenticated(true);
      }

      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setBusy(false);
    }
  }

  async function logoutEmployee() {
    await fetch("/api/employee/login", {
      method: "DELETE",
      credentials: "same-origin",
    });

    setAuthenticated(false);
    setRole("super-admin");
    setPermissions([]);
    setDisplayName("");
    setUsername("");
    setPassword("");
    setLoginMode("employee");
    router.replace("/");
  }

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F6FA] text-sm text-slate-500">
        Checking admin session...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#101827] px-5 text-white">
        <form onSubmit={login} className="w-full max-w-md rounded-3xl border border-slate-700 bg-[#182337] p-8 shadow-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-cyan-400">Gonn'a Global</p>
          <h1 className="mt-3 text-3xl font-bold">Dashboard Login</h1>
          <p className="mb-6 mt-2 text-sm text-slate-400">Sign in with your assigned account.</p>

          <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-900 p-1">
            <button type="button" onClick={() => { setLoginMode("admin"); setError(""); setUsername(""); }} className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${loginMode === "admin" ? "bg-cyan-400 text-slate-950" : "text-slate-400"}`}>
              Super Admin
            </button>
            <button type="button" onClick={() => { setLoginMode("employee"); setError(""); setUsername(""); }} className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${loginMode === "employee" ? "bg-cyan-400 text-slate-950" : "text-slate-400"}`}>
              Employee
            </button>
          </div>

          <label className="mb-4 block text-sm text-slate-300">
            {loginMode === "admin" ? "Admin email" : "Employee username"}
            <input
              type={loginMode === "admin" ? "email" : "text"}
              required
              autoComplete="username"
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-600 bg-slate-900 px-4 py-3 text-white outline-none focus:border-cyan-400"
              placeholder={loginMode === "admin" ? "you@example.com" : "Enter your username"}
            />
          </label>

          <label className="block text-sm text-slate-300">
            Password
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-600 bg-slate-900 px-4 py-3 text-white outline-none focus:border-cyan-400"
              placeholder="Enter your password"
            />
          </label>

          {error && <p role="alert" className="mt-4 text-sm text-red-400">{error}</p>}

          <button disabled={busy} className="mt-6 w-full rounded-xl bg-cyan-400 px-4 py-3 font-bold text-slate-950 disabled:opacity-60">
            {busy ? "Signing in..." : loginMode === "admin" ? "Sign in as Super Admin" : "Sign in as Employee"}
          </button>
        </form>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F6FA] text-slate-900">
      <div className="flex min-h-screen">
        {mobileOpen && (
          <button aria-label="Close navigation" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-30 bg-black/40 lg:hidden" />
        )}

        <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
          <div className="border-b border-slate-100 px-6 py-6">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-blue-600">Gonn'a Global</p>
            <p className="mt-1 text-lg font-bold tracking-tight">
              {role === "super-admin" ? "Super Admin" : "Employee Portal"}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {role === "super-admin" ? "Platform control center" : "Assigned workspace access"}
            </p>
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
            <p className="px-3 pb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Workspace</p>
            {visibleNavigation.map((item) => {
              const active = item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${active ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"}`}
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-base">{item.icon}</span>
                  {item.label}
                  {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-blue-600" />}
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-slate-100 p-4">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-xs font-semibold text-slate-700">
                {role === "super-admin" ? "Administrator" : displayName}
              </p>
              <p className="mt-1 truncate text-xs text-slate-400">
                {role === "super-admin" ? email || "Authenticated session" : `@${username}`}
              </p>
              {role === "employee" && (
                <button onClick={() => void logoutEmployee()} className="mt-3 text-xs font-semibold text-red-600 hover:text-red-700">
                  Sign out
                </button>
              )}
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-7">
            <div className="flex items-center gap-3">
              <button onClick={() => setMobileOpen(true)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm lg:hidden" aria-label="Open navigation">☰</button>
              <div>
                <p className="text-sm font-semibold">
                  {visibleNavigation.find((item) =>
                    item.href === (pathname === "/" ? "/" : `/${pathname.split("/")[1]}`)
                  )?.label || (role === "super-admin" ? "Super Admin" : "Employee Portal")}
                </p>
                <p className="hidden text-xs text-slate-400 sm:block">
                  Gonn'a Global · {role === "super-admin" ? "Administration" : "Employee Workspace"}
                </p>
              </div>
            </div>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">Session active</span>
          </header>
          <main className="w-full flex-1 p-4 sm:p-7 lg:p-9">{children}</main>
        </div>
      </div>
    </div>
  );
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-[#F5F6FA] text-sm text-slate-500">Loading admin dashboard...</div>}>
      <AdminShellContent>{children}</AdminShellContent>
    </Suspense>
  );
}
