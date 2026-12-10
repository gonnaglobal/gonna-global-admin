"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  UserRound,
  Building2,
  Clock3,
  Megaphone,
  LockKeyhole,
  RefreshCw,
  CheckCircle2,
} from "lucide-react";

type AdminInfo = {
  authenticated: boolean;
  email?: string;
};

function SettingCard({
  icon,
  title,
  description,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-blue-50 p-2.5 text-blue-600">{icon}</span>
        <div>
          <h2 className="font-bold text-slate-900">{title}</h2>
          <p className="mt-1 text-sm leading-5 text-slate-500">{description}</p>
        </div>
      </div>
      <div className="mt-5 border-t border-slate-100 pt-5">{children}</div>
    </section>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center">
      <span className="text-sm text-slate-500">{label}</span>
      <span className="text-sm font-semibold text-slate-800">{value}</span>
    </div>
  );
}

export default function SettingsModule() {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const [admin, setAdmin] = useState<AdminInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadAdmin() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/login", {
        cache: "no-store",
      });
      const result = await response.json();

      if (!response.ok || !result.authenticated) {
        throw new Error("Unable to verify the current admin session.");
      }

      setAdmin(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load settings.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAdmin();
  }, []);

  async function logoutAdmin() {
    if (!window.confirm("Are you sure you want to log out of Super Admin?")) return;

    setLoggingOut(true);
    try {
      const response = await fetch("/api/admin/login", {
        method: "DELETE",
        credentials: "same-origin",
      });

      if (!response.ok) throw new Error("Unable to log out. Please try again.");

      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Logout failed.");
      setLoggingOut(false);
    }
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">
            Administration
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Settings
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Platform configuration, account information and security overview.
          </p>
        </div>

        <button
          onClick={() => void loadAdmin()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-2">
        <SettingCard
          icon={<UserRound size={19} />}
          title="Administrator account"
          description="Currently authenticated Super Admin account."
        >
          {loading ? (
            <p className="text-sm text-slate-400">Verifying admin session...</p>
          ) : (
            <>
              <InfoRow label="Admin email" value={admin?.email || "Unavailable"} />
              <InfoRow label="Account status" value={admin?.authenticated ? "Authenticated" : "Not authenticated"} />
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-700">
                <CheckCircle2 size={17} /> Admin session verified
              </div>
            </>
          )}
        </SettingCard>

        <SettingCard
          icon={<Building2 size={19} />}
          title="Platform information"
          description="Core information about the Gonn'a Global platform."
        >
          <InfoRow label="Platform" value="Gonn'a Global" />
          <InfoRow label="Admin panel" value="Super Admin Dashboard" />
          <InfoRow label="Environment" value={process.env.NODE_ENV === "production" ? "Production" : "Development"} />
          <InfoRow label="Database" value="Firebase / Cloud Firestore" />
        </SettingCard>

        <SettingCard
          icon={<Clock3 size={19} />}
          title="Trial policies"
          description="Current trial durations implemented in the main platform."
        >
          <InfoRow label="Institution trial" value="30 days" />
          <InfoRow label="Mentor trial" value="15 days" />
          <InfoRow label="Trial initialization" value="Launch date / account creation" />
          <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">
            These are informational settings. Trial dates and access policies are
            controlled by the main platform. This dashboard does not modify them.
          </p>
        </SettingCard>

        <SettingCard
          icon={<Megaphone size={19} />}
          title="Announcement configuration"
          description="Available announcement targeting options."
        >
          <InfoRow label="Everyone" value="Available" />
          <InfoRow label="Students" value="Available" />
          <InfoRow label="Mentors" value="Available" />
          <InfoRow label="Institutions" value="Available" />
          <InfoRow label="Announcement storage" value="Firestore" />
        </SettingCard>

        <SettingCard
          icon={<LockKeyhole size={19} />}
          title="Security and sessions"
          description="Current Super Admin authentication configuration."
        >
          <InfoRow label="Session cookie" value="HTTP-only" />
          <InfoRow label="Cookie security" value="SameSite Strict" />
          <InfoRow label="Session duration" value="7 days" />
          <InfoRow label="Authorization" value="Server-side verification" />
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-800">
            <ShieldCheck size={16} className="mt-0.5 shrink-0" />
            Passwords, session secrets and Firebase credentials are never displayed
            in this dashboard.
          </div>
        </SettingCard>

        <SettingCard
          icon={<ShieldCheck size={19} />}
          title="Data and permissions"
          description="How administrative operations are protected."
        >
          <InfoRow label="Admin API protection" value="verifyAdmin()" />
          <InfoRow label="Database access" value="Firebase Admin SDK" />
          <InfoRow label="Subscription monitoring" value="Read-only" />
          <InfoRow label="Trial policy management" value="Read-only" />
          <InfoRow label="Payment processing" value="Not yet implemented" />
        </SettingCard>

        <SettingCard
          icon={<LockKeyhole size={19} />}
          title="Sign out"
          description="End your current Super Admin session on this device."
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-500">
              You will need to sign in again to access the dashboard.
            </p>
            <button
              type="button"
              onClick={() => void logoutAdmin()}
              disabled={loggingOut}
              className="inline-flex items-center justify-center rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loggingOut ? "Signing out..." : "Logout"}
            </button>
          </div>
        </SettingCard>
      </div>
    </div>
  );
}
