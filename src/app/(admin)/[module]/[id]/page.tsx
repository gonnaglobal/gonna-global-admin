import { connection } from "next/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { notFound } from "next/navigation";
import { adminDb } from "@/lib/firebase-admin";
import { verifyAdminOrEmployee, verifyEmployee } from "@/lib/employee-auth";
import { cookies } from "next/headers";
import InstitutionDetail from "@/components/institution-detail";
import MentorDetail from "@/components/mentor-detail";
import OpportunityDetail from "@/components/opportunity-detail";

async function getStudent(id: string) {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore.toString();

  const request = new Request("http://localhost/api/students/" + encodeURIComponent(id), {
    headers: { cookie: cookieHeader },
  });

  await verifyAdminOrEmployee(request, "students");

  const doc = await adminDb.collection("users").doc(id).get();
  if (!doc.exists) return null;

  const data = doc.data()!;
  const roles = Array.isArray(data.roles) ? data.roles : [];
  const isStudent =
    (data.activeRole === "user" || (!data.activeRole && data.role === "user")) &&
    !roles.includes("mentor") &&
    !roles.includes("institution");

  if (!isStudent) return null;

  const [applications, saved, viewed] = await Promise.all([
    adminDb.collection("applications").where("userId", "==", id).get(),
    adminDb.collection("savedOpportunities").where("userId", "==", id).get(),
    adminDb.collection("recentlyViewedOpportunities").where("userId", "==", id).get(),
  ]);

  const date = (value: any): string | null => {
    if (!value) return null;
    if (typeof value.toDate === "function") return value.toDate().toISOString();
    if (value instanceof Date) return value.toISOString();
    return typeof value === "string" ? value : null;
  };

  const activityItems = [
    ...applications.docs.map((item) => {
      const record = item.data();
      return {
        id: item.id,
        type: "application",
        opportunityId: record.opportunityId ?? null,
        date: date(record.createdAt) ?? date(record.appliedAt) ?? date(record.updatedAt),
        status: record.status ?? null,
      };
    }),
    ...saved.docs.map((item) => {
      const record = item.data();
      return {
        id: item.id,
        type: "saved",
        opportunityId: record.opportunityId ?? (item.id.startsWith(id + "_") ? item.id.slice(id.length + 1) : null),
        date: date(record.createdAt) ?? date(record.savedAt),
        status: null,
      };
    }),
    ...viewed.docs.map((item) => {
      const record = item.data();
      return {
        id: item.id,
        type: "viewed",
        opportunityId: record.opportunityId ?? null,
        date: date(record.viewedAt) ?? date(record.createdAt),
        status: null,
      };
    }),
  ];

  const opportunityIds = [...new Set(
    activityItems
      .map((item) => item.opportunityId)
      .filter((value): value is string => typeof value === "string" && value.length > 0)
  )];

  const opportunityDocs = await Promise.all(
    opportunityIds.map((opportunityId) =>
      adminDb.collection("opportunities").doc(opportunityId).get()
    )
  );

  const opportunityMap = new Map(
    opportunityDocs.filter((item) => item.exists).map((item) => {
      const opportunity = item.data()!;
      return [item.id, {
        title: opportunity.title ?? opportunity.name ?? "Untitled opportunity",
        organization: opportunity.organization ?? opportunity.company ?? opportunity.university ?? "Opportunity",
        type: opportunity.type ?? null,
      }];
    })
  );

  const recentActivity = activityItems
    .map((item) => ({
      ...item,
      opportunity: item.opportunityId ? opportunityMap.get(item.opportunityId) ?? null : null,
    }))
    .sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")))
    .slice(0, 50);

  return {
    id: doc.id,
    name: data.fullName ?? data.displayName ?? "Unnamed student",
    email: data.email ?? "—",
    phone: data.phoneNumber ?? data.phone ?? "—",
    country: data.homeCountry ?? data.country ?? "—",
    gender: data.gender ?? "—",
    about: data.aboutMe ?? "",
    education: Array.isArray(data.education) ? data.education : [],
    interests: Array.isArray(data.interests) ? data.interests : [],
    skills: Array.isArray(data.skills) ? data.skills : [],
    languages: Array.isArray(data.languages) ? data.languages : [],
    careerGoals: data.careerGoals ?? "",
    resume: Boolean(data.resumeURL || data.resumeUrl || data.resume),
    plan: String(data.studentProStatus ?? "").toLowerCase() === "active" ? "Pro" : "Basic",
    proStatus: data.studentProStatus ?? "inactive",
    subscriptionStatus: data.studentSubscriptionStatus ?? data.subscriptionStatus ?? "—",
    joined: date(data.createdAt),
    updated: date(data.updatedAt),
    activity: {
      applications: applications.size,
      saved: saved.size,
      viewed: viewed.size,
      recent: recentActivity,
    },
  };
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-bold text-slate-900">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <div className="mt-1 break-words text-sm font-semibold text-slate-800">{value || "—"}</div>
    </div>
  );
}

function Languages({ items }: { items: unknown[] }) {
  if (!items.length) return <p className="text-sm text-slate-400">No languages provided.</p>;

  return (
    <div className="space-y-3">
      {items.map((item: any, index) => (
        <div key={index} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
          <div className="flex items-center gap-3">
            <span className="text-xl">{typeof item === "string" ? "" : item.flag ?? ""}</span>
            <span className="text-sm font-semibold text-slate-800">
              {typeof item === "string" ? item : item.name ?? "Language"}
            </span>
          </div>
          {typeof item !== "string" && item.level && (
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              {item.level}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

function Tags({ items }: { items: unknown[] }) {
  if (!items.length) return <p className="text-sm text-slate-400">No information provided.</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item, index) => (
        <span key={index} className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
          {typeof item === "string" ? item : JSON.stringify(item)}
        </span>
      ))}
    </div>
  );
}

export default async function StudentDetailPage({

  params,
}: {
  params: Promise<{ module: string; id: string }>;
}) {
  await connection();
  const { module, id } = await params;

  const permissionByModule = {
    students: "students",
    institutions: "institutions",
    mentors: "mentors",
    opportunities: "opportunities",
  } as const;

  if (!(module in permissionByModule)) notFound();

  const requiredPermission =
    permissionByModule[module as keyof typeof permissionByModule];

  const cookieStore = await cookies();
  const request = new Request("http://localhost/", {
    headers: { cookie: cookieStore.toString() },
  });

  try {
    await verifyAdminOrEmployee(request, requiredPermission);
  } catch {
    const employee = await verifyEmployee(request).catch(() => null);
    if (!employee) redirect("/");

    const firstAllowed = employee.permissions.find((permission) =>
      ["overview", "students", "institutions", "opportunities", "mentors", "events", "subscriptions", "analytics", "announcements"].includes(permission)
    );

    redirect(firstAllowed ? `/${firstAllowed}` : "/");
  }

  if (module === "institutions") {
    return <InstitutionDetail id={id} />;
  }
  if (module === "mentors") {
    return <MentorDetail id={id} />;
  }
  if (module === "opportunities") {
    return <OpportunityDetail id={id} />;
  }

  if (module !== "students") notFound();

  const student = await getStudent(id);
  if (!student) notFound();

  return (
    <div className="space-y-6">
      <Link href="/students" className="inline-flex text-sm font-semibold text-blue-700 hover:text-blue-900">
        ← Back to students
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-blue-600">Student profile</p>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">{student.name}</h1>
            <p className="mt-1 text-sm text-slate-500">{student.email}</p>
            <p className="mt-1 text-xs text-slate-400">Student ID: {student.id}</p>
          </div>
          <span className={`w-fit rounded-full px-3 py-1.5 text-sm font-bold ${student.plan === "Pro" ? "bg-violet-50 text-violet-700" : "bg-slate-100 text-slate-700"}`}>
            {student.plan} plan
          </span>
        </div>
        <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <Detail label="Applications" value={student.activity.applications} />
          <Detail label="Saved opportunities" value={student.activity.saved} />
          <Detail label="Recently viewed" value={student.activity.viewed} />
          <Detail label="Joined" value={student.joined} />
        </div>
      </div>

      <Section title="Recent activity">
        <div className="space-y-3">
          {student.activity.recent?.length ? student.activity.recent.map((item) => (
            <div key={`${item.type}-${item.id}`} className="flex flex-col justify-between gap-2 rounded-xl border border-slate-100 p-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-semibold text-slate-800">
                  {item.opportunity?.title ?? "Opportunity details unavailable"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {item.opportunity?.organization ?? "Organization unavailable"}
                  {item.opportunity?.type ? ` · ${item.opportunity.type}` : ""}
                </p>
                <p className="mt-1 text-xs capitalize text-blue-700">
                  {item.type}{item.status ? ` · ${item.status}` : ""}
                </p>
              </div>
              <p className="shrink-0 text-xs text-slate-400">
                {item.date ? new Date(item.date).toLocaleString("en-IN") : "Date unavailable"}
              </p>
            </div>
          )) : (
            <p className="text-sm text-slate-400">No recent activity found.</p>
          )}
        </div>
      </Section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Personal information">
          <div className="grid gap-4 sm:grid-cols-2">
            <Detail label="Full name" value={student.name} />
            <Detail label="Email" value={student.email} />
            <Detail label="Phone" value={student.phone} />
            <Detail label="Country" value={student.country} />
            <Detail label="Gender" value={student.gender} />
            <Detail label="Last updated" value={student.updated} />
          </div>
          {student.about && <p className="mt-5 whitespace-pre-wrap text-sm leading-6 text-slate-600">{student.about}</p>}
        </Section>

        <Section title="Subscription & payments">
          <div className="grid gap-4 sm:grid-cols-2">
            <Detail label="Current plan" value={student.plan} />
            <Detail label="Pro status" value={student.proStatus} />
            <Detail label="Subscription status" value={student.subscriptionStatus} />
            <Detail label="Verified purchases" value="Not available" />
            <Detail label="Total paid" value="Not available" />
          </div>
          <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">
            Payment transaction records are not currently available in the connected data source. No purchase count or revenue total is assumed.
          </p>
        </Section>

        <Section title="Education">
          {student.education.length ? (
            <div className="space-y-3">
              {student.education.map((item: any, index: number) => (
                <div key={index} className="rounded-xl bg-slate-50 p-4">
                  <p className="font-semibold text-slate-800">{item.degree ?? item.level ?? "Education"}</p>
                  <p className="mt-1 text-sm text-slate-600">{item.institution ?? "Institution not provided"}</p>
                  <p className="mt-1 text-xs text-slate-400">{[item.field, item.startYear, item.endYear].filter(Boolean).join(" · ")}</p>
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-slate-400">No education details provided.</p>}
        </Section>

        <Section title="Skills">
          <Tags items={student.skills} />
        </Section>

        <Section title="Interests">
          <Tags items={student.interests} />
        </Section>

        <Section title="Languages known">
          <Languages items={student.languages} />
        </Section>

        <Section title="Career goals">
          {typeof student.careerGoals === "string" && student.careerGoals.trim() ? (
            <p className="whitespace-pre-wrap text-sm leading-7 text-slate-600">{student.careerGoals}</p>
          ) : Array.isArray(student.careerGoals) ? (
            <Tags items={student.careerGoals} />
          ) : (
            <p className="text-sm text-slate-400">No career goals provided.</p>
          )}
        </Section>

        <Section title="Resume">
          <Detail label="Resume uploaded" value={student.resume ? "Yes" : "No"} />
        </Section>
      </div>
    </div>
  );
}
