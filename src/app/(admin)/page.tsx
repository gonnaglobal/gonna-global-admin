"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Analytics = {
  users: { total: number; students: number; institutions: number; mentors: number };
  opportunities: { total: number; active: number; draft: number; archived: number };
  events: { total: number; active: number };
  applications: { total: number };
  registrationTrend: { month: string; count: number }[];
};

type Subscriptions = {
  institutions: { id: string; name: string; accessAllowed: boolean; trialActive: boolean; subscriptionActive: boolean }[];
  mentors: { id: string; name: string; accessAllowed: boolean; trialActive: boolean }[];
  paymentHistoryAvailable: boolean;
};

const modules = [
  ["Students", "Student accounts and profiles", "/students", "♙"],
  ["Institutions", "Institution accounts and access", "/institutions", "▦"],
  ["Opportunities", "Publish, edit and archive opportunities", "/opportunities", "✦"],
  ["Mentors", "Mentors and mentorship activity", "/mentors", "♧"],
  ["Events", "Platform events", "/events", "▣"],
  ["Subscriptions & Payments", "Plans and payment operations", "/subscriptions", "₹"],
  ["Analytics & Reports", "Platform reporting and performance", "/analytics", "▥"],
  ["Announcements", "Platform-wide announcements", "/announcements", "◉"],
  ["Settings", "Administration preferences", "/settings", "⚙"],
];

function Metric({ label, value, note }: { label: string; value: number | string; note?: string }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">{value}</p>
      {note && <p className="mt-2 text-xs text-slate-400">{note}</p>}
    </article>
  );
}

export default function OverviewPage() {
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [subscriptions, setSubscriptions] = useState<Subscriptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/analytics", { credentials: "same-origin" }),
      fetch("/api/subscriptions", { credentials: "same-origin" }),
    ])
      .then(async ([analyticsResponse, subscriptionsResponse]) => {
        const [a, s] = await Promise.all([analyticsResponse.json(), subscriptionsResponse.json()]);
        if (!analyticsResponse.ok) throw new Error(a.error || "Could not load analytics.");
        if (!subscriptionsResponse.ok) throw new Error(s.error || "Could not load subscriptions.");
        if (!cancelled) {
          setAnalytics(a);
          setSubscriptions(s);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load platform data.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  const institutionTrials = subscriptions?.institutions.filter((x) => x.trialActive).length ?? 0;
  const mentorTrials = subscriptions?.mentors.filter((x) => x.trialActive).length ?? 0;
  const activeSubscriptions = subscriptions?.institutions.filter((x) => x.subscriptionActive).length ?? 0;
  const expiredAccess = subscriptions
    ? [...subscriptions.institutions, ...subscriptions.mentors].filter((x) => !x.accessAllowed).length
    : 0;
  const maxRegistration = Math.max(1, ...(analytics?.registrationTrend.map((x) => x.count) ?? []));

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <section className="flex flex-col justify-between gap-5 rounded-2xl bg-[#14213D] p-7 text-white sm:flex-row sm:items-center sm:p-9">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-300">Platform overview</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Welcome to Super Admin</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">Your central command centre for Gonn'a Global platform operations.</p>
        </div>
        <span className="w-fit rounded-xl bg-white/10 px-4 py-3 text-sm font-medium text-blue-100">Live platform data</span>
      </section>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      <section>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-900">Platform users</h2>
          <p className="mt-1 text-sm text-slate-500">Account registrations across the platform</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Total users" value={loading ? "—" : analytics?.users.total ?? 0} note="All registered accounts" />
          <Metric label="Students" value={loading ? "—" : analytics?.users.students ?? 0} />
          <Metric label="Institutions" value={loading ? "—" : analytics?.users.institutions ?? 0} />
          <Metric label="Mentors" value={loading ? "—" : analytics?.users.mentors ?? 0} />
        </div>
      </section>

      <section>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-900">Opportunities & engagement</h2>
          <p className="mt-1 text-sm text-slate-500">Content and activity across Gonn'a Global</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Total opportunities" value={loading ? "—" : analytics?.opportunities.total ?? 0} />
          <Metric label="Active opportunities" value={loading ? "—" : analytics?.opportunities.active ?? 0} />
          <Metric label="Draft opportunities" value={loading ? "—" : analytics?.opportunities.draft ?? 0} />
          <Metric label="Archived opportunities" value={loading ? "—" : analytics?.opportunities.archived ?? 0} />
          <Metric label="Total applications" value={loading ? "—" : analytics?.applications.total ?? 0} />
          <Metric label="Total events" value={loading ? "—" : analytics?.events.total ?? 0} />
          <Metric label="Active events" value={loading ? "—" : analytics?.events.active ?? 0} />
        </div>
      </section>

      <section>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-900">Subscriptions & access</h2>
          <p className="mt-1 text-sm text-slate-500">Current institution and mentor access based on recorded trial and subscription dates</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Institution trials" value={loading ? "—" : institutionTrials} note="Currently active" />
          <Metric label="Mentor trials" value={loading ? "—" : mentorTrials} note="Currently active" />
          <Metric label="Active subscriptions" value={loading ? "—" : activeSubscriptions} note="Institutions" />
          <Metric label="Expired access" value={loading ? "—" : expiredAccess} note="Institutions and mentors" />
        </div>
        <p className="mt-3 text-xs text-slate-400">
          {subscriptions?.paymentHistoryAvailable === false
            ? "Payment transaction history is not connected yet. No revenue figures are displayed."
            : ""}
        </p>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5">
          <h2 className="text-lg font-bold text-slate-900">Registration trend</h2>
          <p className="mt-1 text-sm text-slate-500">Monthly user registrations from available Firestore timestamps</p>
        </div>
        {loading ? <p className="text-sm text-slate-400">Loading registration data…</p> :
          analytics?.registrationTrend.length ? (
            <div className="space-y-3">
              {analytics.registrationTrend.map((item) => (
                <div key={item.month} className="grid grid-cols-[75px_1fr_35px] items-center gap-3">
                  <span className="text-xs text-slate-500">{item.month}</span>
                  <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-blue-600" style={{ width: `${(item.count / maxRegistration) * 100}%` }} />
                  </div>
                  <span className="text-right text-xs font-semibold text-slate-700">{item.count}</span>
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-slate-400">No registration timestamps available yet.</p>}
      </section>

    </div>
  );
}
