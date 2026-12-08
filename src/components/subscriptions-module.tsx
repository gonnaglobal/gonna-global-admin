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
  AlertCircle,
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

      <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
        <AlertCircle className="mt-0.5 shrink-0 text-amber-700" size={19} />
        <div>
          <p className="text-sm font-semibold text-amber-900">
            Payment processing is not yet available
          </p>
          <p className="mt-1 text-sm leading-6 text-amber-800">
            The platform currently stores plan selections and institution subscription
            access information. Checkout, payment transactions, refunds and revenue
            records are not yet implemented. No payment history or revenue is being
            fabricated here.
          </p>
        </div>
      </div>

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
    </div>
  );
}
