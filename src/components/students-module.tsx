"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Users, RefreshCw, GraduationCap, CheckCircle2, Clock, AlertCircle } from "lucide-react";

type Student = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  country: string;
  plan: "Pro" | "Basic";
  interests: string[];
  onboardingCompleted: boolean;
  createdAt: string | null;
};

export default function StudentsModule() {
  const router = useRouter();
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/students", { cache: "no-store" });
      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Unable to load students");
      setStudents(data.students ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load students");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();

    return students.filter((student) => {
      const matchesSearch =
        !query ||
        student.fullName.toLowerCase().includes(query) ||
        student.email.toLowerCase().includes(query) ||
        student.country.toLowerCase().includes(query);

      const matchesFilter =
        filter === "all" ||
        (filter === "completed" && student.onboardingCompleted) ||
        (filter === "pending" && !student.onboardingCompleted);

      return matchesSearch && matchesFilter;
    });
  }, [students, search, filter]);

  const completed = students.filter((student) => student.onboardingCompleted).length;
  const pending = students.length - completed;

  const stats = [
    { label: "Total students", value: students.length, icon: Users },
    { label: "Onboarding completed", value: completed, icon: CheckCircle2 },
    { label: "Onboarding pending", value: pending, icon: Clock },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">Platform management</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Students</h1>
          <p className="mt-1 text-sm text-slate-500">View and monitor registered student accounts.</p>
        </div>
        <button onClick={loadStudents} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50">
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map(({ label, value, icon: Icon }) => (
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
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email or country..." className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
          </div>
          <select value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500">
            <option value="all">All students</option>
            <option value="completed">Onboarding completed</option>
            <option value="pending">Onboarding pending</option>
          </select>
        </div>

        {error ? (
          <div className="flex items-start gap-3 p-6 text-sm text-red-700">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <div><p className="font-semibold">Could not load student records</p><p className="mt-1">{error}</p></div>
          </div>
        ) : loading ? (
          <div className="p-12 text-center text-sm text-slate-500">Loading student records...</div>
        ) : filteredStudents.length === 0 ? (
          <div className="p-12 text-center">
            <GraduationCap size={30} className="mx-auto text-slate-300" />
            <p className="mt-3 font-semibold text-slate-700">No students found</p>
            <p className="mt-1 text-sm text-slate-500">Try changing your search or filter.</p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Student</th>
                    <th className="px-5 py-3 font-semibold">Country</th>
                    <th className="px-5 py-3 font-semibold">Plan</th>
                    <th className="px-5 py-3 font-semibold">Onboarding</th>
                    <th className="px-5 py-3 font-semibold">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((student) => (
                    <tr key={student.id} onClick={() => router.push(`/students/${encodeURIComponent(student.id)}`)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") router.push(`/students/${encodeURIComponent(student.id)}`); }} role="link" tabIndex={0} className="cursor-pointer hover:bg-blue-50/60 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">{student.fullName || "Unnamed student"}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{student.email}</p>
                      </td>
                      <td className="px-5 py-4 text-slate-600">{student.country || "—"}</td>
                      <td className="px-5 py-4 text-slate-600">{student.plan}</td>
                      <td className="px-5 py-4">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${student.onboardingCompleted ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                          {student.onboardingCompleted ? "Completed" : "Pending"}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-500">{student.createdAt ? new Date(student.createdAt).toLocaleDateString() : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-slate-100 md:hidden">
              {filteredStudents.map((student) => (
                <div key={student.id} onClick={() => router.push(`/students/${encodeURIComponent(student.id)}`)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") router.push(`/students/${encodeURIComponent(student.id)}`); }} role="link" tabIndex={0} className="cursor-pointer space-y-2 p-4 hover:bg-blue-50/60 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{student.fullName || "Unnamed student"}</p>
                      <p className="break-all text-xs text-slate-500">{student.email}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${student.onboardingCompleted ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                      {student.onboardingCompleted ? "Completed" : "Pending"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{[student.country, student.plan].filter(Boolean).join(" · ") || "No additional details"}</p>
                </div>
              ))}
            </div>
          </>
        )}

        {!loading && !error && (
          <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
            Showing {filteredStudents.length} of {students.length} students
          </div>
        )}
      </div>
    </div>
  );
}
