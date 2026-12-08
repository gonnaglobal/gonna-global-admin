"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Search, RefreshCw, CheckCircle2, Clock, CreditCard, AlertCircle } from "lucide-react";

type Institution = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  country: string;
  institutionType: string;
  website: string;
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

function formatDate(value: string | null) {
  if (!value) return "Not initialized";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function InstitutionsModule() {
  const router = useRouter();
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const loadInstitutions = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/institutions", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load institutions");
      setInstitutions(data.institutions ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load institutions");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInstitutions();
  }, [loadInstitutions]);

  const stats = useMemo(() => ({
    total: institutions.length,
    trials: institutions.filter((i) => i.trialActive).length,
    expired: institutions.filter((i) => !i.trialActive && !i.subscriptionActive).length,
    subscriptions: institutions.filter((i) => i.subscriptionActive).length,
  }), [institutions]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return institutions.filter((i) => {
      const matchesSearch =
        !query ||
        i.fullName.toLowerCase().includes(query) ||
        i.email.toLowerCase().includes(query) ||
        i.country.toLowerCase().includes(query) ||
        i.institutionType.toLowerCase().includes(query);

      const matchesFilter =
        filter === "all" ||
        (filter === "trial" && i.trialActive) ||
        (filter === "subscription" && i.subscriptionActive) ||
        (filter === "expired" && !i.trialActive && !i.subscriptionActive) ||
        (filter === "uninitialized" && i.accessReason === "trial_not_initialized");

      return matchesSearch && matchesFilter;
    });
  }, [institutions, search, filter]);

  const cards = [
    { label: "Total institutions", value: stats.total, icon: Building2 },
    { label: "Active trials", value: stats.trials, icon: Clock },
    { label: "Active subscriptions", value: stats.subscriptions, icon: CreditCard },
    { label: "No active access", value: stats.expired, icon: AlertCircle },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">Platform management</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Institutions</h1>
          <p className="mt-1 text-sm text-slate-500">Institution accounts, trial periods and subscription access.</p>
        </div>
        <button onClick={loadInstitutions} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50">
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
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search institution, email or country..." className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
          </div>
          <select value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500">
            <option value="all">All institutions</option>
            <option value="trial">Active trials</option>
            <option value="subscription">Active subscriptions</option>
            <option value="expired">No active access</option>
            <option value="uninitialized">Trial not initialized</option>
          </select>
        </div>

        {error ? (
          <div className="flex items-start gap-3 p-6 text-sm text-red-700">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <div><p className="font-semibold">Could not load institution records</p><p className="mt-1">{error}</p></div>
          </div>
        ) : loading ? (
          <div className="p-12 text-center text-sm text-slate-500">Loading institution records...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Building2 size={30} className="mx-auto text-slate-300" />
            <p className="mt-3 font-semibold text-slate-700">No institutions found</p>
            <p className="mt-1 text-sm text-slate-500">Try changing your search or filter.</p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto xl:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Institution</th>
                    <th className="px-5 py-3 font-semibold">Type / Country</th>
                    <th className="px-5 py-3 font-semibold">Trial period</th>
                    <th className="px-5 py-3 font-semibold">Subscription</th>
                    <th className="px-5 py-3 font-semibold">Access</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((i) => (
                    <tr key={i.id} onClick={() => router.push(`/institutions/${encodeURIComponent(i.id)}`)} className="cursor-pointer hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">{i.fullName || "Unnamed institution"}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{i.email}</p>
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        <p>{i.institutionType || "—"}</p>
                        <p className="mt-0.5 text-xs text-slate-400">{i.country || "—"}</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-slate-700">{formatDate(i.trialStartedAt)} – {formatDate(i.trialEndsAt)}</p>
                        <p className={`mt-1 text-xs font-semibold ${i.trialActive ? "text-emerald-700" : "text-slate-500"}`}>
                          {i.trialActive ? `${Math.ceil((i.trialRemainingMs ?? 0) / 86400000)} days remaining` : i.trialEndsAt ? "Expired" : "Not initialized"}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-slate-700">{i.subscriptionPlan || "No plan"}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{i.subscriptionStatus}</p>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${i.accessAllowed ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                          {i.accessAllowed ? "Access active" : "No access"}
                        </span>
                        <p className="mt-1 text-xs text-slate-400">{i.accessReason.replaceAll("_", " ")}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 xl:hidden">
              {filtered.map((i) => (
                <div key={i.id} onClick={() => router.push(`/institutions/${encodeURIComponent(i.id)}`)} className="cursor-pointer space-y-3 p-4 hover:bg-slate-50/70">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900">{i.fullName || "Unnamed institution"}</p>
                      <p className="break-all text-xs text-slate-500">{i.email}</p>
                      <p className="mt-1 text-xs text-slate-400">{[i.institutionType, i.country].filter(Boolean).join(" · ")}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${i.accessAllowed ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                      {i.accessAllowed ? "Active" : "No access"}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-slate-400">Trial expires</p>
                      <p className="mt-1 font-semibold text-slate-700">{formatDate(i.trialEndsAt)}</p>
                      <p className="mt-1 text-slate-500">{i.trialActive ? `${Math.ceil((i.trialRemainingMs ?? 0) / 86400000)} days left` : i.trialEndsAt ? "Expired" : "Not initialized"}</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-slate-400">Subscription</p>
                      <p className="mt-1 font-semibold text-slate-700">{i.subscriptionPlan || "No plan"}</p>
                      <p className="mt-1 text-slate-500">{i.subscriptionStatus}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {!loading && !error && (
          <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
            Showing {filtered.length} of {institutions.length} institutions
          </div>
        )}
      </div>
    </div>
  );
}
