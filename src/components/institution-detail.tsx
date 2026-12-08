"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type InstitutionData = {
  institution: {
    id: string;
    fullName: string;
    email: string;
    phone: string;
    country: string;
    institutionType: string;
    website: string;
    bio: string;
    onboardingCompleted: boolean;
    createdAt: string | null;
    updatedAt: string | null;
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
  opportunities: Array<{
    id: string;
    title: string;
    organization: string;
    description: string;
    type: string;
    mode: string;
    location: string;
    deadline: string | null;
    funding: string;
    status: string;
    createdAt: string | null;
  }>;
  applications: Array<{
    id: string;
    userId: string;
    applicantName: string;
    applicantEmail: string;
    opportunityId: string;
    opportunityTitle: string;
    status: string;
    appliedAt: string | null;
  }>;
  stats: {
    totalOpportunities: number;
    activeOpportunities: number;
    archivedOpportunities: number;
    totalApplications: number;
    applied: number;
    reviewing: number;
    approved: number;
    rejected: number;
  };
  payments: {
    available: boolean;
    message: string;
  };
};

function date(value: string | null) {
  if (!value) return "Not available";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? "Not available"
    : parsed.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-bold text-slate-900">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Detail({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <div className="mt-1 break-words text-sm font-semibold text-slate-800">
        {value || "—"}
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  color = "blue",
}: {
  label: string;
  value: number;
  color?: "blue" | "green" | "amber" | "red";
}) {
  const styles = {
    blue: "bg-blue-50 text-blue-700",
    green: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    red: "bg-red-50 text-red-700",
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-2 inline-flex rounded-lg px-3 py-1 text-2xl font-bold ${styles[color]}`}>
        {value}
      </p>
    </div>
  );
}

export default function InstitutionDetail({ id }: { id: string }) {
  const [data, setData] = useState<InstitutionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"opportunities" | "applications">("opportunities");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(
          `/api/institutions/${encodeURIComponent(id)}`,
          { cache: "no-store" }
        );
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Unable to load institution");
        }

        if (!cancelled) setData(result);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to load institution");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        Loading institution profile...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-4">
        <Link href="/institutions" className="text-sm font-semibold text-blue-700">
          ← Back to institutions
        </Link>
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          {error || "Institution not found."}
        </div>
      </div>
    );
  }

  const { institution: i, opportunities, applications, stats, payments } = data;

  return (
    <div className="space-y-6">
      <Link href="/institutions" className="inline-flex text-sm font-semibold text-blue-700 hover:text-blue-900">
        ← Back to institutions
      </Link>

      <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
              Institution profile
            </p>
            <h1 className="mt-2 break-words text-2xl font-bold text-slate-900">
              {i.fullName || "Unnamed institution"}
            </h1>
            <p className="mt-1 break-all text-sm text-slate-500">{i.email || "No email provided"}</p>
            <p className="mt-1 break-all text-xs text-slate-400">Institution ID: {i.id}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <span className={`w-fit rounded-full px-3 py-1.5 text-xs font-bold ${i.accessAllowed ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
              {i.accessAllowed ? "Access active" : "No access"}
            </span>
            <span className={`w-fit rounded-full px-3 py-1.5 text-xs font-bold ${i.onboardingCompleted ? "bg-blue-50 text-blue-700" : "bg-amber-50 text-amber-700"}`}>
              {i.onboardingCompleted ? "Onboarding completed" : "Onboarding incomplete"}
            </span>
          </div>
        </div>

        <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <Detail label="Opportunities posted" value={stats.totalOpportunities} />
          <Detail label="Applications received" value={stats.totalApplications} />
          <Detail label="Subscription plan" value={i.subscriptionPlan || "No plan"} />
          <Detail label="Joined" value={date(i.createdAt)} />
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Total opportunities" value={stats.totalOpportunities} />
        <Stat label="Active opportunities" value={stats.activeOpportunities} color="green" />
        <Stat label="Archived opportunities" value={stats.archivedOpportunities} color="amber" />
        <Stat label="Applications received" value={stats.totalApplications} color="blue" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Institution information">
          <div className="grid gap-4 sm:grid-cols-2">
            <Detail label="Institution name" value={i.fullName} />
            <Detail label="Email" value={i.email} />
            <Detail label="Phone" value={i.phone} />
            <Detail label="Country" value={i.country} />
            <Detail label="Institution type" value={i.institutionType} />
            <Detail
              label="Website"
              value={i.website ? (
                <a href={i.website} target="_blank" rel="noopener noreferrer" className="text-blue-700 hover:underline">
                  {i.website}
                </a>
              ) : "—"}
            />
            <Detail label="Account created" value={date(i.createdAt)} />
            <Detail label="Last updated" value={date(i.updatedAt)} />
          </div>
          {i.bio && (
            <p className="mt-5 whitespace-pre-wrap text-sm leading-6 text-slate-600">
              {i.bio}
            </p>
          )}
        </Section>

        <Section title="Trial & access">
          <div className="grid gap-4 sm:grid-cols-2">
            <Detail label="Trial started" value={date(i.trialStartedAt)} />
            <Detail label="Trial expires" value={date(i.trialEndsAt)} />
            <Detail label="Trial status" value={i.trialActive ? "Active" : i.trialEndsAt ? "Expired" : "Not initialized"} />
            <Detail
              label="Time remaining"
              value={
                i.trialActive && i.trialRemainingMs !== null
                  ? `${Math.ceil(i.trialRemainingMs / 86400000)} days`
                  : "—"
              }
            />
            <Detail label="Access status" value={i.accessAllowed ? "Allowed" : "Restricted"} />
            <Detail label="Access reason" value={i.accessReason.replaceAll("_", " ")} />
          </div>
        </Section>

        <Section title="Subscription information">
          <div className="grid gap-4 sm:grid-cols-2">
            <Detail label="Plan" value={i.subscriptionPlan || "No plan"} />
            <Detail label="Status" value={i.subscriptionStatus} />
            <Detail label="Subscription starts" value={date(i.subscriptionStartsAt)} />
            <Detail label="Subscription ends" value={date(i.subscriptionEndsAt)} />
            <Detail label="Currently active" value={i.subscriptionActive ? "Yes" : "No"} />
          </div>
        </Section>

        <Section title="Payments">
          <p className="text-sm font-semibold text-slate-700">
            Verified payment history: {payments.available ? "Available" : "Not available"}
          </p>
          <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">
            {payments.message}
          </p>
        </Section>
      </div>

      <Section title="Application overview">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Detail label="Applied" value={stats.applied} />
          <Detail label="Reviewing" value={stats.reviewing} />
          <Detail label="Approved" value={stats.approved} />
          <Detail label="Rejected" value={stats.rejected} />
        </div>
      </Section>

      <Section title="Institution activity">
        <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-4">
          <button
            onClick={() => setTab("opportunities")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab === "opportunities" ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}
          >
            Opportunities ({opportunities.length})
          </button>
          <button
            onClick={() => setTab("applications")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab === "applications" ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}
          >
            Applications ({applications.length})
          </button>
        </div>

        {tab === "opportunities" ? (
          <div className="mt-4 space-y-3">
            {opportunities.length ? opportunities.map((item) => (
              <article key={item.id} className="rounded-xl border border-slate-100 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="break-words font-semibold text-slate-900">{item.title}</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {[item.type, item.mode, item.location].filter(Boolean).join(" · ") || "No additional details"}
                    </p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${item.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                    {item.status || "Status unavailable"}
                  </span>
                </div>
                {item.description && (
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">{item.description}</p>
                )}
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
                  <span>Deadline: {item.deadline || "Not specified"}</span>
                  <span>Funding: {item.funding || "Not specified"}</span>
                  <span>Created: {date(item.createdAt)}</span>
                </div>
              </article>
            )) : (
              <p className="py-8 text-center text-sm text-slate-400">No opportunities found for this institution.</p>
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {applications.length ? applications.map((item) => (
              <article key={item.id} className="rounded-xl border border-slate-100 p-4">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0">
                    <h3 className="break-words font-semibold text-slate-900">{item.applicantName}</h3>
                    <p className="mt-1 break-all text-xs text-slate-500">{item.applicantEmail || "No email provided"}</p>
                    <p className="mt-2 text-sm text-slate-700">{item.opportunityTitle}</p>
                    <p className="mt-1 text-xs text-slate-400">Applied: {date(item.appliedAt)}</p>
                  </div>
                  <span className="w-fit rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                    {item.status}
                  </span>
                </div>
                <Link
                  href={`/students/${encodeURIComponent(item.userId)}`}
                  className="mt-3 inline-flex text-xs font-semibold text-blue-700 hover:underline"
                >
                  View student profile →
                </Link>
              </article>
            )) : (
              <p className="py-8 text-center text-sm text-slate-400">No applications found for this institution.</p>
            )}
          </div>
        )}
      </Section>
    </div>
  );
}
