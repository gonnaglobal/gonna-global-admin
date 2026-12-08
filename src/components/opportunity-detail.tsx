"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Opportunity = {
  id: string;
  title: string;
  organization: string;
  description: string;
  posterUrl: string;
  location: string;
  eligibility: string;
  responsibilities: string;
  type: string;
  mode: string;
  deadline: string;
  funding: string;
  careerDomain: string;
  deadlineType: string;
  benefits: string;
  applicationLink: string;
  locationRegion: string;
  experienceLevel: string;
  status: string;
  postedByType: string;
  postedByLabel: string;
  createdBy: string;
  createdAt: string | null;
  updatedAt: string | null;
  archivedAt: string | null;
};

type Application = {
  id: string;
  userId: string;
  applicantName: string;
  applicantEmail: string;
  applicantPhone: string;
  status: string;
  appliedAt: string | null;
};

type Stats = {
  totalApplications: number;
  applied: number;
  reviewing: number;
  approved: number;
  rejected: number;
};

function date(value: string | null) {
  return value
    ? new Date(value).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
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

export default function OpportunityDetail({ id }: { id: string }) {
  const [opportunity, setOpportunity] = useState<Opportunity | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const response = await fetch(
          `/api/opportunities/${encodeURIComponent(id)}`,
          { cache: "no-store" }
        );

        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load opportunity");

        if (active) {
          setOpportunity(data.opportunity);
          setApplications(data.applications || []);
          setStats(data.stats || null);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Request failed");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return <div className="rounded-2xl border bg-white p-8 text-sm text-slate-500">Loading opportunity...</div>;
  }

  if (error || !opportunity) {
    return (
      <div className="space-y-4">
        <Link href="/opportunities" className="text-sm font-semibold text-blue-700">← Back to opportunities</Link>
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          {error || "Opportunity not found."}
        </div>
      </div>
    );
  }

  const isArchived =
    opportunity.status === "archived" ||
    (!!opportunity.deadline &&
      new Date(`${opportunity.deadline.slice(0, 10)}T23:59:59`).getTime() < Date.now());

  return (
    <div className="space-y-6">
      <Link href="/opportunities" className="inline-flex text-sm font-semibold text-blue-700 hover:text-blue-900">
        ← Back to opportunities
      </Link>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {opportunity.posterUrl && (
          <div className="border-b border-slate-100 bg-slate-50 p-4">
            <img
              src={opportunity.posterUrl}
              alt={`${opportunity.title} poster`}
              className="mx-auto max-h-72 w-full rounded-xl object-contain"
            />
          </div>
        )}

        <div className="p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-blue-600">Opportunity profile</p>
              <h1 className="mt-2 text-2xl font-bold text-slate-900">{opportunity.title}</h1>
              <p className="mt-1 text-sm text-slate-500">{opportunity.organization || "Organization not specified"}</p>
              <p className="mt-2 text-xs text-slate-400">Opportunity ID: {opportunity.id}</p>
            </div>
            <span className={`w-fit rounded-full px-3 py-1.5 text-sm font-bold ${isArchived ? "bg-slate-100 text-slate-700" : "bg-emerald-50 text-emerald-700"}`}>
              {isArchived ? "Archived" : "Active"}
            </span>
          </div>

          <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Category" value={opportunity.type} />
            <Field label="Mode" value={opportunity.mode} />
            <Field label="Deadline" value={opportunity.deadline} />
            <Field label="Funding" value={opportunity.funding} />
          </div>

          {opportunity.applicationLink && (
            <a
              href={opportunity.applicationLink}
              target="_blank"
              rel="noreferrer"
              className="mt-5 inline-flex rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Open application link ↗
            </a>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          ["Total applications", stats?.totalApplications ?? 0],
          ["Applied", stats?.applied ?? 0],
          ["Reviewing", stats?.reviewing ?? 0],
          ["Approved", stats?.approved ?? 0],
          ["Rejected", stats?.rejected ?? 0],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs text-slate-500">{label}</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Opportunity information">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Organization" value={opportunity.organization} />
            <Field label="Category" value={opportunity.type} />
            <Field label="Career domain" value={opportunity.careerDomain} />
            <Field label="Experience level" value={opportunity.experienceLevel} />
            <Field label="Mode" value={opportunity.mode} />
            <Field label="Location" value={opportunity.location} />
            <Field label="Location region" value={opportunity.locationRegion} />
            <Field label="Funding / stipend" value={opportunity.funding} />
            <Field label="Deadline" value={opportunity.deadline} />
            <Field label="Deadline type" value={opportunity.deadlineType} />
          </div>
        </Section>

        <Section title="Publishing information">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Status" value={opportunity.status} />
            <Field label="Posted by" value={opportunity.postedByLabel || opportunity.postedByType} />
            <Field label="Creator ID" value={opportunity.createdBy} />
            <Field label="Created at" value={date(opportunity.createdAt)} />
            <Field label="Last updated" value={date(opportunity.updatedAt)} />
            <Field label="Archived at" value={date(opportunity.archivedAt)} />
          </div>
        </Section>

        <Section title="Description">
          <p className="whitespace-pre-wrap text-sm leading-7 text-slate-600">
            {opportunity.description || "No description provided."}
          </p>
        </Section>

        <Section title="Eligibility">
          <p className="whitespace-pre-wrap text-sm leading-7 text-slate-600">
            {opportunity.eligibility || "No eligibility details provided."}
          </p>
        </Section>

        <Section title="Responsibilities">
          <p className="whitespace-pre-wrap text-sm leading-7 text-slate-600">
            {opportunity.responsibilities || "No responsibilities provided."}
          </p>
        </Section>

        <Section title="Benefits">
          <p className="whitespace-pre-wrap text-sm leading-7 text-slate-600">
            {opportunity.benefits || "No benefits provided."}
          </p>
        </Section>
      </div>

      <Section title={`Applications (${applications.length})`}>
        {applications.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">No applications found for this opportunity.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs text-slate-500">
                  <th className="px-3 py-3 font-semibold">Applicant</th>
                  <th className="px-3 py-3 font-semibold">Email</th>
                  <th className="px-3 py-3 font-semibold">Phone</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 font-semibold">Applied at</th>
                  <th className="px-3 py-3 font-semibold">Profile</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((item) => (
                  <tr key={item.id} className="border-b border-slate-50 last:border-0">
                    <td className="px-3 py-4 font-semibold text-slate-800">{item.applicantName}</td>
                    <td className="px-3 py-4 text-slate-600">{item.applicantEmail || "—"}</td>
                    <td className="px-3 py-4 text-slate-600">{item.applicantPhone || "—"}</td>
                    <td className="px-3 py-4">
                      <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">{item.status}</span>
                    </td>
                    <td className="px-3 py-4 text-xs text-slate-500">{date(item.appliedAt)}</td>
                    <td className="px-3 py-4">
                      <Link href={`/students/${encodeURIComponent(item.userId)}`} className="font-semibold text-blue-700 hover:underline">
                        View student
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </div>
  );
}
