"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const navigation = [
  { label: "Overview", href: "/", icon: "⌂" },
  { label: "Students", href: "/students", icon: "♙" },
  { label: "Institutions", href: "/institutions", icon: "▦" },
  { label: "Opportunities", href: "/opportunities", icon: "✦" },
  { label: "Mentors", href: "/mentors", icon: "♧" },
  { label: "Events", href: "/events", icon: "▣" },
  { label: "Subscriptions & Payments", href: "/subscriptions", icon: "₹" },
  { label: "Analytics & Reports", href: "/analytics", icon: "▥" },
  { label: "Announcements", href: "/announcements", icon: "◉" },
  { label: "Employee Login Details", href: "/employee-login-details", icon: "▤" },
  { label: "Spectator Mode", href: "/spectator-mode", icon: "◉" },
  { label: "Settings", href: "/settings", icon: "⚙" },
];

function AdminShellContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/login", { credentials: "same-origin" })
      .then((response) => {
        if (active) setAuthenticated(response.ok);
      })
      .catch(() => {
        if (active) setAuthenticated(false);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => { active = false; };
  }, []);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Login failed.");
      setAuthenticated(true);
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setBusy(false);
    }
  }

  if (checking) {
    return <div className="flex min-h-screen items-center justify-center bg-[#F5F6FA] text-sm text-slate-500">Checking admin session...</div>;
  }

  if (!authenticated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#101827] px-5 text-white">
        <form onSubmit={login} className="w-full max-w-md rounded-3xl border border-slate-700 bg-[#182337] p-8 shadow-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-cyan-400">Gonn'a Global</p>
          <h1 className="mt-3 text-3xl font-bold">Super Admin</h1>
          <p className="mb-7 mt-2 text-sm text-slate-400">Sign in to manage your platform.</p>
          <label className="mb-4 block text-sm text-slate-300">Admin email
            <input type="email" required autoComplete="username" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-600 bg-slate-900 px-4 py-3 text-white outline-none focus:border-cyan-400" placeholder="you@example.com" />
          </label>
          <label className="block text-sm text-slate-300">Password
            <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-600 bg-slate-900 px-4 py-3 text-white outline-none focus:border-cyan-400" placeholder="Enter your password" />
          </label>
          {error && <p role="alert" className="mt-4 text-sm text-red-400">{error}</p>}
          <button disabled={busy} className="mt-6 w-full rounded-xl bg-cyan-400 px-4 py-3 font-bold text-slate-950 disabled:opacity-60">{busy ? "Signing in..." : "Sign in to dashboard"}</button>
        </form>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F6FA] text-slate-900">
      <div className="flex min-h-screen">
        {mobileOpen && <button aria-label="Close navigation" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-30 bg-black/40 lg:hidden" />}
        <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
          <div className="border-b border-slate-100 px-6 py-6">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-blue-600">Gonn'a Global</p>
            <p className="mt-1 text-lg font-bold tracking-tight">Super Admin</p>
            <p className="mt-1 text-xs text-slate-400">Platform control center</p>
          </div>
          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
            <p className="px-3 pb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">Workspace</p>
            {navigation.map((item) => {
              const active = item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${active ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"}`}>
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-base">{item.icon}</span>
                  {item.label}
                  {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-blue-600" />}
                </Link>
              );
            })}
          </nav>
          <div className="border-t border-slate-100 p-4">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-xs font-semibold text-slate-700">Administrator</p>
              <p className="mt-1 truncate text-xs text-slate-400">{email || "Authenticated session"}</p>
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-7">
            <div className="flex items-center gap-3">
              <button onClick={() => setMobileOpen(true)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm lg:hidden" aria-label="Open navigation">☰</button>
              <div>
                <p className="text-sm font-semibold">{navigation.find((item) => item.href === (pathname === "/" ? "/" : `/${pathname.split("/")[1]}`))?.label || "Super Admin"}</p>
                <p className="hidden text-xs text-slate-400 sm:block">Gonn'a Global · Administration</p>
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
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center bg-[#F5F6FA] text-sm text-slate-500">
        Loading admin dashboard...
      </div>
    }>
      <AdminShellContent>{children}</AdminShellContent>
    </Suspense>
  );
}
