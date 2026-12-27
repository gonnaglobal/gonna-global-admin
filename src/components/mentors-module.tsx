"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, RefreshCw, Users, Clock, CheckCircle2, AlertCircle, GraduationCap } from "lucide-react";

type Mentor = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  country: string;
  expertise: string;
  experience: string;
  linkedin: string;
  onboardingCompleted: boolean;
  createdAt: string | null;
  trialStartedAt: string | null;
  trialEndsAt: string | null;
  trialActive: boolean;
  trialRemainingMs: number | null;
  subscriptionStatus: string;
  subscriptionPlan: string | null;
  subscriptionStartsAt: string | null;
  subscriptionEndsAt: string | null;
  subscriptionActive: boolean;
  accessAllowed: boolean;
  accessReason: string;
};


function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";

  if (Array.isArray(value)) {
    return value.map(displayValue).filter((item) => item !== "—").join(", ") || "—";
  }

  if (typeof value === "object") {
    const item = value as Record<string, unknown>;
    const role = item.role;
    const company = item.company;
    const period = item.period ||
      [item.startDate, item.endDate].filter(Boolean).join(" – ");
    const location = item.location;

    return [role, company, period, location]
      .filter(Boolean)
      .map(String)
      .join(" · ") || "Experience details available";
  }

  return String(value);
}

function formatDate(value: string | null) {
  if (!value) return "Not initialized";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function MentorsModule() {
  const router = useRouter();
  const [mentors, setMentors] = useState<Mentor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const loadMentors = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/mentors", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load mentors");
      setMentors(data.mentors ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load mentors");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMentors();
  }, [loadMentors]);

  const stats = useMemo(() => ({
    total: mentors.length,
    active: mentors.filter((m) => m.accessAllowed).length,
    subscriptions: mentors.filter((m) => m.subscriptionActive).length,
    expired: mentors.filter((m) => !m.accessAllowed && m.trialEndsAt).length,
    uninitialized: mentors.filter((m) => !m.trialEndsAt && !m.subscriptionActive).length,
  }), [mentors]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return mentors.filter((m) => {
      const matchesSearch =
        !query ||
        m.fullName.toLowerCase().includes(query) ||
        m.email.toLowerCase().includes(query) ||
        m.country.toLowerCase().includes(query) ||
        m.expertise.toLowerCase().includes(query);

      const matchesFilter =
        filter === "all" ||
        (filter === "active" && m.trialActive) ||
        (filter === "expired" && m.trialEndsAt && !m.trialActive) ||
        (filter === "uninitialized" && !m.trialEndsAt);

      return matchesSearch && Boolean(matchesFilter);
    });
  }, [mentors, search, filter]);

  const cards = [
    { label: "Total mentors", value: stats.total, icon: Users },
    { label: "Active access", value: stats.active, icon: CheckCircle2 },
    { label: "Paid subscriptions", value: stats.subscriptions, icon: GraduationCap },
    { label: "Trial not initialized", value: stats.uninitialized, icon: Clock },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">Platform management</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Mentors</h1>
          <p className="mt-1 text-sm text-slate-500">Mentor profiles, expertise, subscriptions and access.</p>
        </div>
        <button onClick={loadMentors} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50">
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">{label}</p>
              <span className="rounded-xl bg-blue-50 p-2 text-blue-700"><Icon size={18} /></span>
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums text-slate-900">{loading ? "—" : value.toLocaleString()}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search mentor, email or expertise..." className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
          </div>
          <select value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500">
            <option value="all">All mentors</option>
            <option value="active">Active access</option>
              <option value="subscription">Paid subscriptions</option>
            <option value="expired">Expired trials</option>
            <option value="uninitialized">Trial not initialized</option>
          </select>
        </div>

        {error ? (
          <div className="flex items-start gap-3 p-6 text-sm text-red-700">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <div><p className="font-semibold">Could not load mentor records</p><p className="mt-1">{error}</p></div>
          </div>
        ) : loading ? (
          <div className="p-12 text-center text-sm text-slate-500">Loading mentor records...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <GraduationCap size={30} className="mx-auto text-slate-300" />
            <p className="mt-3 font-semibold text-slate-700">No mentors found</p>
            <p className="mt-1 text-sm text-slate-500">Try changing your search or filter.</p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto xl:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Mentor</th>
                    <th className="px-5 py-3 font-semibold">Expertise</th>
                    <th className="px-5 py-3 font-semibold">Experience</th>
                    <th className="px-5 py-3 font-semibold">Plan / trial</th>
                    <th className="px-5 py-3 font-semibold">Access</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((m) => (
                    <tr key={m.id} onClick={() => router.push(`/mentors/${encodeURIComponent(m.id)}`)} className="cursor-pointer hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">{m.fullName || "Unnamed mentor"}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{m.email}</p>
                        <p className="mt-0.5 text-xs text-slate-400">{m.country || "Country not specified"}</p>
                      </td>
                      <td className="px-5 py-4 text-slate-600">{displayValue(m.expertise)}</td>
                      <td className="px-5 py-4 text-slate-600">{displayValue(m.experience)}</td>
                      <td className="px-5 py-4">
                        <p className="text-slate-700">{formatDate(m.trialStartedAt)} – {formatDate(m.trialEndsAt)}</p>
                        <p className={`mt-1 text-xs font-semibold ${m.trialActive ? "text-emerald-700" : "text-slate-500"}`}>
                          {m.subscriptionActive
                            ? `Paid · ${m.subscriptionPlan || "Subscription"}`
                            : m.trialActive
                              ? `${Math.ceil((m.trialRemainingMs ?? 0) / 86400000)} days remaining`
                              : m.trialEndsAt ? "Expired" : "Not initialized"}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${m.accessAllowed ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                          {m.accessAllowed ? "Active" : "No access"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 xl:hidden">
              {filtered.map((m) => (
                <div key={m.id} onClick={() => router.push(`/mentors/${encodeURIComponent(m.id)}`)} className="cursor-pointer space-y-3 p-4 hover:bg-slate-50/70">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{m.fullName || "Unnamed mentor"}</p>
                      <p className="break-all text-xs text-slate-500">{m.email}</p>
                      <p className="mt-1 text-xs text-slate-400">{[displayValue(m.expertise), displayValue(m.experience), m.country].filter((value) => value && value !== "—").join(" · ")}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${m.accessAllowed ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                      {m.accessAllowed ? "Active" : "No access"}
                    </span>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3 text-xs">
                    <p className="text-slate-400">Trial period</p>
                    <p className="mt-1 font-semibold text-slate-700">{formatDate(m.trialStartedAt)} – {formatDate(m.trialEndsAt)}</p>
                    <p className="mt-1 text-slate-500">{m.trialActive ? `${Math.ceil((m.trialRemainingMs ?? 0) / 86400000)} days remaining` : m.trialEndsAt ? "Expired" : "Not initialized"}</p>
                  </div>
                  {m.linkedin && <a href={m.linkedin} target="_blank" rel="noreferrer" className="inline-block text-xs font-semibold text-blue-700 hover:underline">View LinkedIn profile ↗</a>}
                </div>
              ))}
            </div>
          </>
        )}

        {!loading && !error && (
          <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
            Showing {filtered.length} of {mentors.length} mentors
          </div>
        )}
      </div>
    </div>
  );
}
