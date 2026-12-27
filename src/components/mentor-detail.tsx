"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Mentor = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  country: string;
  expertise: unknown;
  experience: unknown;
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

function formatDate(value: string | null) {
  if (!value) return "Not initialized";
  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (Array.isArray(value)) return value.map(displayValue).join(", ");
  if (typeof value === "object") {
    const item = value as Record<string, unknown>;
    return Object.entries(item)
      .filter(([, v]) => v !== null && v !== undefined && v !== "")
      .map(([key, v]) => `${key}: ${displayValue(v)}`)
      .join(" · ") || "—";
  }
  return String(value);
}


function ExperienceDetails({ value }: { value: unknown }) {
  if (!value || (Array.isArray(value) && !value.length)) {
    return <p className="text-sm text-slate-400">No experience provided.</p>;
  }

  const entries = Array.isArray(value) ? value : [value];

  if (entries.every((item) => typeof item !== "object" || item === null)) {
    return <p className="text-sm font-semibold text-slate-800">{displayValue(value)}</p>;
  }

  return (
    <div className="space-y-3">
      {entries.map((entry, index) => {
        if (!entry || typeof entry !== "object") return null;

        const item = entry as Record<string, unknown>;
        const period = item.period ||
          [item.startDate, item.endDate].filter(Boolean).join(" – ");

        return (
          <div key={index} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            {item.role !== undefined && item.role !== null && item.role !== "" && (
              <p className="font-semibold text-slate-900">{displayValue(item.role)}</p>
            )}
            {item.company !== undefined && item.company !== null && item.company !== "" && (
              <p className="mt-1 text-sm text-slate-600">{displayValue(item.company)}</p>
            )}
            {period && (
              <p className="mt-2 text-xs font-medium text-blue-700">{displayValue(period)}</p>
            )}
            {item.location !== undefined && item.location !== null && item.location !== "" && (
              <p className="mt-1 text-xs text-slate-500">{displayValue(item.location)}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <div className="mt-1 break-words text-sm font-semibold text-slate-800">
        {value || "—"}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-bold text-slate-900">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function MentorDetail({ id }: { id: string }) {
  const [mentor, setMentor] = useState<Mentor | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadMentor() {
      try {
        setLoading(true);
        const response = await fetch(`/api/mentors/${encodeURIComponent(id)}`, {
          cache: "no-store",
        });
        const data = await response.json();

        if (!response.ok) throw new Error(data.error || "Unable to load mentor");

        if (active) setMentor(data.mentor ?? data);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Request failed");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadMentor();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Loading mentor profile...</div>;
  }

  if (error || !mentor) {
    return (
      <div className="space-y-4">
        <Link href="/mentors" className="text-sm font-semibold text-blue-700">← Back to mentors</Link>
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          {error || "Mentor not found."}
        </div>
      </div>
    );
  }

  const remainingDays = mentor.trialRemainingMs === null
    ? null
    : Math.ceil(mentor.trialRemainingMs / (1000 * 60 * 60 * 24));

  const accessLabel = mentor.accessAllowed
    ? mentor.subscriptionActive && !mentor.trialActive
      ? "Paid subscription active"
      : "Access active"
    : mentor.accessReason === "trial_expired"
      ? "Trial expired"
      : "No access";

  return (
    <div className="space-y-6">
      <Link href="/mentors" className="inline-flex text-sm font-semibold text-blue-700 hover:text-blue-900">
        ← Back to mentors
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-blue-600">Mentor profile</p>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">{mentor.fullName || "Unnamed mentor"}</h1>
            <p className="mt-1 text-sm text-slate-500">{mentor.email || "No email provided"}</p>
            <p className="mt-1 text-xs text-slate-400">Mentor ID: {mentor.id}</p>
          </div>
          <span className={`w-fit rounded-full px-3 py-1.5 text-sm font-bold ${mentor.accessAllowed ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
            {accessLabel}
          </span>
        </div>

        <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <Detail label="Onboarding" value={mentor.onboardingCompleted ? "Completed" : "Incomplete"} />
          <Detail label="Trial status" value={mentor.trialActive ? "Active" : "Inactive"} />
          <Detail label="Trial remaining" value={remainingDays === null ? "Not initialized" : `${remainingDays} days`} />
          <Detail label="Joined" value={formatDate(mentor.createdAt)} />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Personal information">
          <div className="grid gap-4 sm:grid-cols-2">
            <Detail label="Full name" value={mentor.fullName} />
            <Detail label="Email" value={mentor.email} />
            <Detail label="Phone" value={mentor.phone} />
            <Detail label="Country" value={mentor.country} />
            <Detail label="Onboarding completed" value={mentor.onboardingCompleted ? "Yes" : "No"} />
            <Detail label="Account created" value={formatDate(mentor.createdAt)} />
          </div>
        </Section>

        <Section title="Professional information">
          <div className="grid gap-4">
            <Detail label="Expertise" value={displayValue(mentor.expertise)} />
            <div><p className="text-xs font-medium text-slate-500">Experience</p><div className="mt-2"><ExperienceDetails value={mentor.experience} /></div></div>
            <Detail
              label="LinkedIn"
              value={mentor.linkedin ? (
                <a href={mentor.linkedin} target="_blank" rel="noreferrer" className="text-blue-700 hover:underline">
                  View LinkedIn profile ↗
                </a>
              ) : "Not provided"}
            />
          </div>
        </Section>

        <Section title="Trial & access">
          <div className="grid gap-4 sm:grid-cols-2">
            <Detail label="Trial started" value={formatDate(mentor.trialStartedAt)} />
            <Detail label="Trial ends" value={formatDate(mentor.trialEndsAt)} />
            <Detail label="Trial status" value={mentor.trialActive ? "Active" : "Inactive"} />
            <Detail label="Access" value={mentor.accessAllowed ? "Allowed" : "Restricted"} />
            <Detail label="Access reason" value={mentor.accessReason.replaceAll("_", " ")} />
            <Detail label="Remaining time" value={remainingDays === null ? "Not initialized" : `${remainingDays} days`} />
          </div>
        </Section>

        <Section title="Payments & subscriptions">
          <div className="grid gap-4 sm:grid-cols-2">
            <Detail label="Subscription status" value="Not available" />
            <Detail label="Verified purchases" value="Not available" />
            <Detail label="Total paid" value="Not available" />
          </div>
          <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">
            Verified mentor payment and subscription records are not available in the connected data source. No transactions or revenue figures are assumed.
          </p>
        </Section>
      </div>
    </div>
  );
}
