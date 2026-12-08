"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, Users, GraduationCap, Building2, Briefcase,
  CalendarDays, FileText, RefreshCw, AlertCircle, TrendingUp
} from "lucide-react";

type Analytics = {
  generatedAt: string;
  users: { total: number; students: number; institutions: number; mentors: number };
  opportunities: { total: number; active: number; draft: number; archived: number };
  events: { total: number; active: number };
  applications: { total: number };
  registrationTrend: { month: string; count: number }[];
};

function Metric({ label, value, icon: Icon }: {
  label: string;
  value: number;
  icon: React.ElementType;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className="rounded-xl bg-blue-50 p-2 text-blue-700"><Icon size={18} /></span>
      </div>
      <p className="mt-3 text-3xl font-bold tabular-nums text-slate-900">
        {value.toLocaleString()}
      </p>
    </div>
  );
}

function Breakdown({ label, value, total }: {
  label: string;
  value: number;
  total: number;
}) {
  const percentage = total > 0 ? (value / total) * 100 : 0;

  return (
    <div className="space-y-2">
      <div className="flex justify-between gap-3 text-sm">
        <span className="text-slate-600">{label}</span>
        <span className="font-semibold tabular-nums text-slate-900">
          {value.toLocaleString()} · {percentage.toFixed(1)}%
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-blue-600 transition-all"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

export default function AnalyticsModule() {
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/analytics", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to load analytics");
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load analytics");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const trend = useMemo(() => {
    if (!data?.registrationTrend.length) return [];
    const max = Math.max(...data.registrationTrend.map((item) => item.count), 1);
    return data.registrationTrend.map((item) => ({
      ...item,
      height: Math.max((item.count / max) * 100, 3),
    }));
  }, [data]);

  if (loading && !data) {
    return <div className="p-12 text-center text-sm text-slate-500">Loading platform analytics...</div>;
  }

  if (error && !data) {
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-8">
        <div className="flex items-center gap-3 text-red-700">
          <AlertCircle size={20} />
          <p className="font-semibold">Unable to load analytics</p>
        </div>
        <p className="mt-2 text-sm text-slate-600">{error}</p>
        <button onClick={loadAnalytics} className="mt-5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white">
          Retry
        </button>
      </div>
    );
  }

  if (!data) return null;

  const maxStatus = Math.max(
    data.opportunities.active,
    data.opportunities.draft,
    data.opportunities.archived,
    1
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">Platform intelligence</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Analytics & Reports</h1>
          <p className="mt-1 text-sm text-slate-500">Live overview of Gonn'a Global platform activity.</p>
        </div>
        <button onClick={loadAnalytics} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm disabled:opacity-50">
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      {error && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{error}. Showing the last loaded data.</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Total registered users" value={data.users.total} icon={Users} />
        <Metric label="Total opportunities" value={data.opportunities.total} icon={Briefcase} />
        <Metric label="Total applications" value={data.applications.total} icon={FileText} />
        <Metric label="Event listings" value={data.events.total} icon={CalendarDays} />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-2">
            <Users size={19} className="text-blue-700" />
            <h2 className="font-bold text-slate-900">User distribution</h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">Registered accounts by platform role</p>
          <div className="mt-6 space-y-5">
            <Breakdown label="Students" value={data.users.students} total={data.users.total} />
            <Breakdown label="Institutions" value={data.users.institutions} total={data.users.total} />
            <Breakdown label="Mentors" value={data.users.mentors} total={data.users.total} />
          </div>
          <div className="mt-6 grid grid-cols-3 gap-2 border-t border-slate-100 pt-5">
            {[
              { label: "Students", value: data.users.students, icon: GraduationCap },
              { label: "Institutions", value: data.users.institutions, icon: Building2 },
              { label: "Mentors", value: data.users.mentors, icon: Users },
            ].map(({ label, value, icon: Icon }) => (
              <div key={label} className="text-center">
                <Icon size={18} className="mx-auto text-slate-400" />
                <p className="mt-2 text-xl font-bold text-slate-900">{value.toLocaleString()}</p>
                <p className="mt-1 text-xs text-slate-500">{label}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-2">
            <Activity size={19} className="text-blue-700" />
            <h2 className="font-bold text-slate-900">Opportunity status</h2>
          </div>
          <p className="mt-1 text-sm text-slate-500">Current listing distribution</p>
          <div className="mt-7 space-y-6">
            {[
              { label: "Active", value: data.opportunities.active, color: "bg-emerald-500" },
              { label: "Draft", value: data.opportunities.draft, color: "bg-amber-500" },
              { label: "Archived", value: data.opportunities.archived, color: "bg-slate-400" },
            ].map((item) => (
              <div key={item.label}>
                <div className="mb-2 flex justify-between text-sm">
                  <span className="text-slate-600">{item.label}</span>
                  <span className="font-semibold text-slate-900">{item.value.toLocaleString()}</span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                  <div className={`h-full rounded-full ${item.color}`} style={{ width: `${(item.value / maxStatus) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-7 rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">Active events</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{data.events.active.toLocaleString()}</p>
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-2">
          <TrendingUp size={19} className="text-blue-700" />
          <h2 className="font-bold text-slate-900">Registration trend</h2>
        </div>
        <p className="mt-1 text-sm text-slate-500">Monthly new user registrations · latest 12 available months</p>

        {trend.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">No registration date data available yet.</div>
        ) : (
          <div className="mt-7 flex h-56 items-end gap-2 overflow-x-auto pb-2 sm:gap-4">
            {trend.map((item) => (
              <div key={item.month} className="flex h-full min-w-9 flex-1 flex-col items-center justify-end gap-2">
                <span className="text-xs font-semibold tabular-nums text-slate-700">{item.count}</span>
                <div className="flex w-full flex-1 items-end">
                  <div className="w-full rounded-t-md bg-blue-500" style={{ height: `${item.height}%` }} />
                </div>
                <span className="text-[10px] text-slate-500">{item.month}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>Data sourced from production Firestore records.</span>
        <span>Last updated: {new Date(data.generatedAt).toLocaleString()}</span>
      </div>
    </div>
  );
}
