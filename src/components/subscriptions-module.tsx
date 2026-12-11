"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CreditCard,
  Users,
  GraduationCap,
  Building2,
  RefreshCw,
  Search,
  Clock3,
  ShieldCheck,
} from "lucide-react";

type Account = {
  id: string;
  name: string;
  email: string;
  plan: string | null;
  subscriptionStatus?: string;
  subscriptionStart?: string | null;
  subscriptionEnd?: string | null;
  billingCycle?: string | null;
  trialStart: string | null;
  trialEnd: string | null;
  trialActive: boolean;
  subscriptionActive?: boolean;
  accessAllowed: boolean;
  accessReason: string;
};

type SubscriptionData = {
  institutions: Account[];
  mentors: Account[];
  payments: unknown[];
  paymentHistoryAvailable: boolean;
};

type Student = {
  id: string;
  name: string;
  email: string;
  country: string;
  plan: "Basic" | "Pro";
  createdAt: string | null;
};

function dateLabel(value: string | null | undefined) {
  if (!value) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function Status({ active, label }: { active: boolean; label: string }) {
  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
      active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
    }`}>
      {label}
    </span>
  );
}

function StatCard({
  label,
  value,
  icon,
  detail,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  detail: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className="rounded-xl bg-blue-50 p-2.5 text-blue-600">{icon}</span>
      </div>
      <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-400">{detail}</p>



    </div>
  );
}

export default function SubscriptionsModule() {
  const [data, setData] = useState<SubscriptionData>({
    institutions: [],
    mentors: [],
    payments: [],
    paymentHistoryAvailable: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [accountType, setAccountType] = useState("all");
  const [status, setStatus] = useState("all");
  const [activeSection, setActiveSection] = useState("Overview");
  const [students, setStudents] = useState<Student[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentsLoaded, setStudentsLoaded] = useState(false);
  const [studentsError, setStudentsError] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [studentPlan, setStudentPlan] = useState("all");

  const [currentStudentPricing, setCurrentStudentPricing] = useState({
    monthlyUsd: 29,
    yearlyUsd: 299,
    monthlyInr: 2639,
    yearlyInr: 27209,
    usdToInr: 91,
  });
  const [studentPricing, setStudentPricing] = useState({
    monthlyUsd: 29,
    yearlyUsd: 299,
    monthlyInr: 2639,
    yearlyInr: 27209,
    usdToInr: 91,
  });
  const [pricingLoading, setPricingLoading] = useState(false);
  const [pricingLoaded, setPricingLoaded] = useState(false);
  const [pricingSaving, setPricingSaving] = useState(false);
  const [pricingError, setPricingError] = useState("");
  const [pricingSuccess, setPricingSuccess] = useState("");

  const [mentorPricing, setMentorPricing] = useState({
    starter: { monthlyUsd: 49, yearlyUsd: 499, monthlyInr: 4459, yearlyInr: 45409 },
    professional: { monthlyUsd: 99, yearlyUsd: 999, monthlyInr: 9009, yearlyInr: 90909 },
    premium: { monthlyUsd: 149, yearlyUsd: 1499, monthlyInr: 13559, yearlyInr: 136409 },
  });
  const [currentMentorPricing, setCurrentMentorPricing] = useState(mentorPricing);
  const [institutionPricing, setInstitutionPricing] = useState({
    monthlyUsd: 199, yearlyUsd: 1999, monthlyInr: 18109, yearlyInr: 181909,
  });
  const [currentInstitutionPricing, setCurrentInstitutionPricing] = useState(institutionPricing);



  useEffect(() => {
    if (!["Students", "Mentors", "Institutions"].includes(activeSection) || pricingLoaded) return;

    const loadPricing = async () => {
      setPricingLoading(true);
      setPricingError("");

      try {
        const response = await fetch("/api/subscriptions/pricing", { cache: "no-store" });
        const result = await response.json();

        if (!response.ok) throw new Error(result.error || "Unable to load pricing.");

        const student = { ...result.studentPro, usdToInr: 91 };
        const mentor = result.mentor;
        const institution = result.institution;

        setStudentPricing(student);
        setCurrentStudentPricing(student);
        setMentorPricing(mentor);
        setCurrentMentorPricing(mentor);
        setInstitutionPricing(institution);
        setCurrentInstitutionPricing(institution);
        setPricingLoaded(true);
      } catch (err) {
        setPricingError(err instanceof Error ? err.message : "Unable to load pricing.");
      } finally {
        setPricingLoading(false);
      }
    };

    void loadPricing();
  }, [activeSection, pricingLoaded]);


  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/subscriptions", {
        cache: "no-store",
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load subscription data.");
      }

      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (activeSection !== "Students" || studentsLoaded) return;

    const loadStudents = async () => {
      setStudentsLoading(true);
      setStudentsError("");

      try {
        const response = await fetch("/api/subscriptions/students", {
          cache: "no-store",
        });
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Unable to load students.");
        }

        setStudents(result.students || []);
        setStudentsLoaded(true);
      } catch (err) {
        setStudentsError(
          err instanceof Error ? err.message : "Unable to load students."
        );
      } finally {
        setStudentsLoading(false);
      }
    };

    void loadStudents();
  }, [activeSection, studentsLoaded]);

  const saveStudentPricing = async () => {
    setPricingSaving(true);
    setPricingError("");
    setPricingSuccess("");

    try {
      const response = await fetch("/api/subscriptions/pricing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monthlyUsd: studentPricing.monthlyUsd,
          yearlyUsd: studentPricing.yearlyUsd,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to save pricing.");
      }

      const normalizedPricing = {
        ...result.studentPro,
        usdToInr: result.usdToInr ?? 91,
      };
      setStudentPricing(normalizedPricing);
      setCurrentStudentPricing(normalizedPricing);
      setPricingSuccess("Student Pro pricing updated successfully.");
      setPricingLoaded(true);
    } catch (err) {
      setPricingError(
        err instanceof Error ? err.message : "Unable to save pricing."
      );
    } finally {
      setPricingSaving(false);
    }
  };

  const saveCategoryPricing = async (
    category: "mentor" | "institution",
    monthlyUsd: number,
    yearlyUsd: number,
    plan?: "starter" | "professional" | "premium"
  ) => {
    setPricingSaving(true);
    setPricingError("");
    setPricingSuccess("");

    try {
      const response = await fetch("/api/subscriptions/pricing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, plan, monthlyUsd, yearlyUsd }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to save pricing.");
      }

      if (category === "institution") {
        setInstitutionPricing(result.institution);
        setCurrentInstitutionPricing(result.institution);
        setPricingSuccess("Institution pricing updated successfully.");
      } else {
        setMentorPricing(result.mentor);
        setCurrentMentorPricing(result.mentor);
        setPricingSuccess("Mentor pricing updated successfully.");
      }
    } catch (err) {
      setPricingError(
        err instanceof Error ? err.message : "Unable to save pricing."
      );
    } finally {
      setPricingSaving(false);
    }
  };

  const allAccounts = useMemo(() => [
    ...data.institutions.map((account) => ({
      ...account,
      type: "Institution",
    })),
    ...data.mentors.map((account) => ({
      ...account,
      type: "Mentor",
    })),
  ], [data]);

  const filtered = allAccounts.filter((account) => {
    const term = search.toLowerCase();
    const matchesSearch =
      account.name.toLowerCase().includes(term) ||
      account.email.toLowerCase().includes(term) ||
      (account.plan || "").toLowerCase().includes(term);

    const matchesType =
      accountType === "all" ||
      account.type.toLowerCase() === accountType;

    const matchesStatus =
      status === "all" ||
      (status === "trial" && account.trialActive) ||
      (status === "subscribed" && account.subscriptionActive) ||
      (status === "expired" && !account.accessAllowed);

    return matchesSearch && matchesType && matchesStatus;
  });

  const filteredStudents = students.filter((student) => {
    const term = studentSearch.trim().toLowerCase();
    const matchesSearch =
      student.name.toLowerCase().includes(term) ||
      student.email.toLowerCase().includes(term) ||
      student.country.toLowerCase().includes(term);
    const matchesPlan = studentPlan === "all" || student.plan === studentPlan;
    return matchesSearch && matchesPlan;
  });

  const activeTrials = allAccounts.filter((account) => account.trialActive).length;
  const activeSubscriptions = data.institutions.filter(
    (account) => account.subscriptionActive
  ).length;
  const expiredAccess = allAccounts.filter(
    (account) => !account.accessAllowed
  ).length;

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">
            Billing and access management
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Subscriptions & Payments
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Monitor membership plans, trials and subscription access.
          </p>
        </div>

        <button
          onClick={() => void loadData()}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw size={16} /> Refresh data
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {["Overview", "Students", "Mentors", "Institutions", "Ads & Promotion"].map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setActiveSection(item)}
            className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
              activeSection === item
                ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                : "border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:bg-blue-50"
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      {activeSection === "Overview" && (
        <>
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Institution accounts"
          value={data.institutions.length}
          icon={<Building2 size={19} />}
          detail="Registered institutions"
        />
        <StatCard
          label="Mentor accounts"
          value={data.mentors.length}
          icon={<GraduationCap size={19} />}
          detail="Registered mentors"
        />
        <StatCard
          label="Active trials"
          value={activeTrials}
          icon={<Clock3 size={19} />}
          detail="Across both account types"
        />
        <StatCard
          label="Active subscriptions"
          value={activeSubscriptions}
          icon={<CreditCard size={19} />}
          detail="Institutions only, based on stored subscription dates"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-slate-500">
            <ShieldCheck size={18} />
            <span className="text-sm font-medium">Accounts with expired access</span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">{expiredAccess}</p>
          <p className="mt-1 text-xs text-slate-400">
            Neither an active trial nor a confirmed active subscription
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-slate-500">
            <Users size={18} />
            <span className="text-sm font-medium">Payment records</span>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">Not available</p>
          <p className="mt-1 text-xs text-slate-400">
            No transaction collection or completed checkout integration found
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Account subscriptions</h2>
          <p className="mt-1 text-sm text-slate-500">
            Live information read from platform user records.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              size={18}
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, email or plan..."
              className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-400"
            />
          </div>

          <select
            value={accountType}
            onChange={(event) => setAccountType(event.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
          >
            <option value="all">All account types</option>
            <option value="institution">Institutions</option>
            <option value="mentor">Mentors</option>
          </select>

          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
          >
            <option value="all">All statuses</option>
            <option value="trial">Active trial</option>
            <option value="subscribed">Active subscription</option>
            <option value="expired">Expired access</option>
          </select>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Loading subscription records...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <CreditCard className="mx-auto text-slate-300" size={34} />
            <p className="mt-3 font-semibold text-slate-800">No matching accounts</p>
            <p className="mt-1 text-sm text-slate-500">
              Try changing your search or filters.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((account) => (
              <article
                key={`${account.type}-${account.id}`}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                        {account.type}
                      </span>
                      <Status
                        active={account.accessAllowed}
                        label={account.accessReason === "subscription"
                          ? "Subscription active"
                          : account.accessReason === "trial"
                            ? "Trial active"
                            : "Access expired"}
                      />
                    </div>
                    <h3 className="mt-3 font-bold text-slate-900">{account.name}</h3>
                    <p className="mt-1 text-sm text-slate-500">{account.email}</p>
                    <p className="mt-3 text-sm text-slate-600">
                      Selected plan: <span className="font-semibold">
                        {account.plan || "No plan selected"}
                      </span>
                      {account.billingCycle && ` · ${account.billingCycle}`}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-sm sm:min-w-[300px]">
                    <div>
                      <p className="text-xs text-slate-400">Trial expiry</p>
                      <p className="mt-1 font-semibold text-slate-700">
                        {dateLabel(account.trialEnd)}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {account.trialActive ? "Active trial" : "Trial inactive"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">
                        {account.type === "Institution" ? "Subscription expiry" : "Plan status"}
                      </p>
                      <p className="mt-1 font-semibold text-slate-700">
                        {account.type === "Institution"
                          ? dateLabel(account.subscriptionEnd)
                          : account.subscriptionStatus || "Not subscribed"}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {account.subscriptionActive ? "Paid access active" : "No confirmed paid access"}
                      </p>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
        </>
      )}


      {activeSection === "Students" && (
        <section className="space-y-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Student Management</h2>
            <p className="mt-1 text-sm text-slate-500">View registered students and their current subscription plans.</p>
          </div>

          <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-base font-bold text-slate-900">Student Pro Pricing</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Manage subscription prices displayed on the student upgrade page.
                </p>
              </div>
              <span className="w-fit rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                Super Admin only
              </span>
            </div>

            <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-bold text-slate-900">Current Live Pricing</p>
                  <p className="mt-1 text-xs text-slate-500">Prices currently saved in Firebase and used by the website.</p>
                </div>
                <span className="w-fit rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">Live prices</span>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-emerald-100 bg-white p-4">
                  <p className="text-xs font-medium text-slate-500">Monthly subscription</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">${currentStudentPricing.monthlyUsd.toLocaleString("en-US")}</p>
                  <p className="mt-1 text-sm text-slate-500">₹{currentStudentPricing.monthlyInr.toLocaleString("en-IN")} / month</p>
                </div>
                <div className="rounded-lg border border-emerald-100 bg-white p-4">
                  <p className="text-xs font-medium text-slate-500">Yearly subscription</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">${currentStudentPricing.yearlyUsd.toLocaleString("en-US")}</p>
                  <p className="mt-1 text-sm text-slate-500">₹{currentStudentPricing.yearlyInr.toLocaleString("en-IN")} / year</p>
                </div>
              </div>
            </div>

            {pricingLoading ? (
              <p className="mt-5 text-sm text-slate-500">Loading current prices...</p>
            ) : (
              <>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 p-4">
                    <label className="text-sm font-semibold text-slate-700">Monthly plan (USD)</label>
                    <div className="mt-2 flex items-center rounded-lg border border-slate-200 px-3">
                      <span className="text-slate-400">$</span>
                      <input
                        type="number"
                        min="0.01"
                        max="100000"
                        step="0.01"
                        value={studentPricing.monthlyUsd}
                        onChange={(event) => {
                          const value = Number(event.target.value);
                          setStudentPricing((current) => ({
                            ...current,
                            monthlyUsd: value,
                            monthlyInr: Math.round(value * 91),
                          }));
                        }}
                        className="w-full bg-transparent px-2 py-3 text-lg font-bold text-slate-900 outline-none"
                      />
                    </div>
                    <p className="mt-2 text-sm text-slate-500">
                      Approx. ₹{Math.round(studentPricing.monthlyUsd * 91).toLocaleString("en-IN")} / month
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 p-4">
                    <label className="text-sm font-semibold text-slate-700">Yearly plan (USD)</label>
                    <div className="mt-2 flex items-center rounded-lg border border-slate-200 px-3">
                      <span className="text-slate-400">$</span>
                      <input
                        type="number"
                        min="0.01"
                        max="100000"
                        step="0.01"
                        value={studentPricing.yearlyUsd}
                        onChange={(event) => {
                          const value = Number(event.target.value);
                          setStudentPricing((current) => ({
                            ...current,
                            yearlyUsd: value,
                            yearlyInr: Math.round(value * 91),
                          }));
                        }}
                        className="w-full bg-transparent px-2 py-3 text-lg font-bold text-slate-900 outline-none"
                      />
                    </div>
                    <p className="mt-2 text-sm text-slate-500">
                      Approx. ₹{Math.round(studentPricing.yearlyUsd * 91).toLocaleString("en-IN")} / year
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-col justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
                  <p className="text-xs text-slate-500">
                    Fixed conversion rate: 1 USD = ₹91. INR prices are calculated automatically.
                  </p>
                  <button
                    type="button"
                    onClick={() => void saveStudentPricing()}
                    disabled={pricingSaving || pricingLoading}
                    className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {pricingSaving ? "Saving..." : "Save Pricing"}
                  </button>
                </div>
              </>
            )}

            {pricingError && (
              <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{pricingError}</p>
            )}
            {pricingSuccess && (
              <p className="mt-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{pricingSuccess}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Total students" value={students.length} icon={<Users size={19} />} detail="All registered student accounts" />
            <StatCard label="Basic students" value={students.filter((student) => student.plan === "Basic").length} icon={<GraduationCap size={19} />} detail="Using the Basic plan" />
            <StatCard label="Pro students" value={students.filter((student) => student.plan === "Pro").length} icon={<ShieldCheck size={19} />} detail="Using Student Pro" />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input value={studentSearch} onChange={(event) => setStudentSearch(event.target.value)} placeholder="Search name, email or country..." className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-400" />
            </div>
            <select value={studentPlan} onChange={(event) => setStudentPlan(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
              <option value="all">All plans</option>
              <option value="Basic">Basic</option>
              <option value="Pro">Pro</option>
            </select>
          </div>

          {studentsError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {studentsError}
              <button type="button" onClick={() => setStudentsLoaded(false)} className="ml-2 font-semibold underline">Retry</button>
            </div>
          )}

          {studentsLoading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">Loading student records...</div>
          ) : filteredStudents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <Users className="mx-auto text-slate-300" size={34} />
              <p className="mt-3 font-semibold text-slate-800">No students found</p>
              <p className="mt-1 text-sm text-slate-500">Try changing your search or plan filter.</p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-4">
                <p className="text-sm font-semibold text-slate-800">{filteredStudents.length} students</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-4 font-semibold">Student</th>
                      <th className="px-5 py-4 font-semibold">Country</th>
                      <th className="px-5 py-4 font-semibold">Plan</th>
                      <th className="px-5 py-4 font-semibold">Joined</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.map((student) => (
                      <tr key={student.id} className="hover:bg-slate-50">
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">{student.name}</p>
                          <p className="mt-1 text-xs text-slate-500">{student.email}</p>
                        </td>
                        <td className="px-5 py-4 text-slate-600">{student.country || "—"}</td>
                        <td className="px-5 py-4">
                          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${student.plan === "Pro" ? "bg-blue-50 text-blue-700" : "bg-slate-100 text-slate-600"}`}>{student.plan}</span>
                        </td>
                        <td className="px-5 py-4 text-slate-600">{dateLabel(student.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {activeSection === "Mentors" && (
        <section className="space-y-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Mentor Management</h2>
            <p className="mt-1 text-sm text-slate-500">
              Manage Starter, Professional and Premium mentor subscription pricing.
            </p>
          </div>

          <div className="grid gap-5 xl:grid-cols-3">
            {(["starter", "professional", "premium"] as const).map((plan) => {
              const draft = mentorPricing[plan];
              const live = currentMentorPricing[plan];
              const title = plan.charAt(0).toUpperCase() + plan.slice(1);

              return (
                <div key={plan} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-bold text-slate-900">{title}</h3>
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                      Live pricing
                    </span>
                  </div>

                  <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Current live prices</p>
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-xs text-slate-500">Monthly</p>
                        <p className="text-xl font-bold text-slate-900">${live.monthlyUsd.toLocaleString("en-US")}</p>
                        <p className="text-xs text-slate-500">₹{live.monthlyInr.toLocaleString("en-IN")}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Yearly</p>
                        <p className="text-xl font-bold text-slate-900">${live.yearlyUsd.toLocaleString("en-US")}</p>
                        <p className="text-xs text-slate-500">₹{live.yearlyInr.toLocaleString("en-IN")}</p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 space-y-4">
                    <div>
                      <label className="text-sm font-semibold text-slate-700">Monthly price (USD)</label>
                      <input
                        type="number"
                        min="0.01"
                        max="100000"
                        step="0.01"
                        value={draft.monthlyUsd}
                        onChange={(event) => {
                          const value = Number(event.target.value);
                          setMentorPricing((current) => ({
                            ...current,
                            [plan]: {
                              ...current[plan],
                              monthlyUsd: value,
                              monthlyInr: Math.round(value * 91),
                            },
                          }));
                        }}
                        className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-3 text-lg font-bold outline-none focus:border-blue-400"
                      />
                      <p className="mt-1 text-xs text-slate-500">Approx. ₹{Math.round(draft.monthlyUsd * 91).toLocaleString("en-IN")} / month</p>
                    </div>

                    <div>
                      <label className="text-sm font-semibold text-slate-700">Yearly price (USD)</label>
                      <input
                        type="number"
                        min="0.01"
                        max="100000"
                        step="0.01"
                        value={draft.yearlyUsd}
                        onChange={(event) => {
                          const value = Number(event.target.value);
                          setMentorPricing((current) => ({
                            ...current,
                            [plan]: {
                              ...current[plan],
                              yearlyUsd: value,
                              yearlyInr: Math.round(value * 91),
                            },
                          }));
                        }}
                        className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-3 text-lg font-bold outline-none focus:border-blue-400"
                      />
                      <p className="mt-1 text-xs text-slate-500">Approx. ₹{Math.round(draft.yearlyUsd * 91).toLocaleString("en-IN")} / year</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => void saveCategoryPricing("mentor", draft.monthlyUsd, draft.yearlyUsd, plan)}
                      disabled={pricingSaving || pricingLoading}
                      className="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                    >
                      {pricingSaving ? "Saving..." : `Save ${title} Pricing`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-xs text-slate-500">Fixed conversion: 1 USD = ₹91. Mentor trial duration remains 15 days.</p>

          {pricingError && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{pricingError}</p>}
          {pricingSuccess && <p className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">{pricingSuccess}</p>}
        </section>
      )}

      {activeSection === "Institutions" && (
        <section className="space-y-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Institution Management</h2>
            <p className="mt-1 text-sm text-slate-500">
              Manage Institution Pro monthly and yearly subscription pricing.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-bold text-slate-900">Institution Pro Pricing</h3>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">Live pricing</span>
            </div>

            <div className="mt-5 rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Current live pricing</p>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg bg-white p-4">
                  <p className="text-xs text-slate-500">Monthly subscription</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">${currentInstitutionPricing.monthlyUsd.toLocaleString("en-US")}</p>
                  <p className="text-sm text-slate-500">₹{currentInstitutionPricing.monthlyInr.toLocaleString("en-IN")} / month</p>
                </div>
                <div className="rounded-lg bg-white p-4">
                  <p className="text-xs text-slate-500">Yearly subscription</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">${currentInstitutionPricing.yearlyUsd.toLocaleString("en-US")}</p>
                  <p className="text-sm text-slate-500">₹{currentInstitutionPricing.yearlyInr.toLocaleString("en-IN")} / year</p>
                </div>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-sm font-semibold text-slate-700">Monthly price (USD)</label>
                <input
                  type="number"
                  min="0.01"
                  max="100000"
                  step="0.01"
                  value={institutionPricing.monthlyUsd}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    setInstitutionPricing((current) => ({
                      ...current,
                      monthlyUsd: value,
                      monthlyInr: Math.round(value * 91),
                    }));
                  }}
                  className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-3 text-lg font-bold outline-none focus:border-blue-400"
                />
                <p className="mt-1 text-xs text-slate-500">Approx. ₹{Math.round(institutionPricing.monthlyUsd * 91).toLocaleString("en-IN")} / month</p>
              </div>
              <div>
                <label className="text-sm font-semibold text-slate-700">Yearly price (USD)</label>
                <input
                  type="number"
                  min="0.01"
                  max="100000"
                  step="0.01"
                  value={institutionPricing.yearlyUsd}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    setInstitutionPricing((current) => ({
                      ...current,
                      yearlyUsd: value,
                      yearlyInr: Math.round(value * 91),
                    }));
                  }}
                  className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-3 text-lg font-bold outline-none focus:border-blue-400"
                />
                <p className="mt-1 text-xs text-slate-500">Approx. ₹{Math.round(institutionPricing.yearlyUsd * 91).toLocaleString("en-IN")} / year</p>
              </div>
            </div>

            <div className="mt-5 flex flex-col justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
              <p className="text-xs text-slate-500">Fixed conversion: 1 USD = ₹91. Institution trial duration remains 30 days.</p>
              <button
                type="button"
                onClick={() => void saveCategoryPricing("institution", institutionPricing.monthlyUsd, institutionPricing.yearlyUsd)}
                disabled={pricingSaving || pricingLoading}
                className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {pricingSaving ? "Saving..." : "Save Institution Pricing"}
              </button>
            </div>
          </div>

          {pricingError && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{pricingError}</p>}
          {pricingSuccess && <p className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">{pricingSuccess}</p>}
        </section>
      )}

    </div>
  );
}
