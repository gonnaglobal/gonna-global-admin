"use client";

import { useCallback, useEffect, useState } from "react";
import {
  UserPlus,
  Users,
  RefreshCw,
  ShieldCheck,
  Eye,
  EyeOff,
  Save,
  Ban,
  CheckCircle2,
} from "lucide-react";

const permissionOptions = [
  { id: "overview", label: "Dashboard Overview" },
  { id: "opportunities", label: "Opportunities" },
  { id: "students", label: "Students" },
  { id: "institutions", label: "Institutions" },
  { id: "mentors", label: "Mentors" },
  { id: "events", label: "Events" },
  { id: "subscriptions", label: "Subscriptions & Payments" },
  { id: "analytics", label: "Analytics & Reports" },
  { id: "announcements", label: "Announcements" },
  { id: "blogs", label: "Blogs Management" },
];

type Employee = {
  id: string;
  name: string;
  username: string;
  active: boolean;
  permissions: string[];
  createdAt?: string | null;
};

const emptyForm = {
  name: "",
  username: "",
  password: "",
  permissions: [] as string[],
};

export default function EmployeeLoginDetailsModule() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/employees", { cache: "no-store" });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to load employees.");
      }

      setEmployees(result.employees || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load employees.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEmployees();
  }, [loadEmployees]);

  function togglePermission(permission: string) {
    setForm((current) => ({
      ...current,
      permissions: current.permissions.includes(permission)
        ? current.permissions.filter((item) => item !== permission)
        : [...current.permissions, permission],
    }));
  }

  function startEdit(employee: Employee) {
    setEditingId(employee.id);
    setForm({
      name: employee.name,
      username: employee.username,
      password: "",
      permissions: [...employee.permissions],
    });
    setSuccess("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetForm() {
    setEditingId("");
    setForm(emptyForm);
    setShowPassword(false);
  }

  async function saveEmployee(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const payload: Record<string, unknown> = {
        name: form.name,
        username: form.username,
        permissions: form.permissions,
      };

      let response: Response;

      if (editingId) {
        const employee = employees.find((item) => item.id === editingId);
        payload.active = employee?.active ?? true;
        if (form.password) payload.password = form.password;

        response = await fetch(`/api/employees/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } else {
        payload.password = form.password;

        response = await fetch("/api/employees", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to save employee.");
      }

      setSuccess(editingId ? "Employee updated successfully." : "Employee account created successfully.");
      resetForm();
      await loadEmployees();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save employee.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(employee: Employee) {
    const action = employee.active ? "disable" : "reactivate";

    if (!window.confirm(`Are you sure you want to ${action} ${employee.name}'s account?`)) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      const response = await fetch(`/api/employees/${employee.id}`, {
        method: employee.active ? "DELETE" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: employee.active
          ? undefined
          : JSON.stringify({
              name: employee.name,
              username: employee.username,
              permissions: employee.permissions,
              active: true,
            }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to update employee status.");
      }

      setSuccess(`Employee account ${employee.active ? "disabled" : "reactivated"}.`);
      await loadEmployees();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update account.");
    }
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">
            Administration
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Employee Login Details
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Create employee accounts and control exactly which dashboard sections they can access.
          </p>
        </div>

        <button
          onClick={() => void loadEmployees()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 size={17} /> {success}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
            <UserPlus size={20} />
          </span>
          <div>
            <h2 className="font-bold text-slate-900">
              {editingId ? "Edit Employee" : "Create Employee Account"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {editingId ? "Update account details and access permissions." : "Set the employee's login credentials and dashboard access."}
            </p>
          </div>
        </div>

        <form onSubmit={saveEmployee} className="mt-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium text-slate-700">
              Employee name
              <input
                required
                minLength={2}
                maxLength={80}
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="Employee name"
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />
            </label>

            <label className="block text-sm font-medium text-slate-700">
              Username
              <input
                required
                minLength={3}
                maxLength={30}
                pattern="[a-zA-Z0-9._-]+"
                value={form.username}
                onChange={(event) => setForm({ ...form, username: event.target.value })}
                placeholder="e.g. opportunity01"
                autoComplete="off"
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />
            </label>
          </div>

          <label className="block text-sm font-medium text-slate-700">
            {editingId ? "New password (leave blank to keep current password)" : "Password"}
            <div className="relative mt-2">
              <input
                required={!editingId}
                minLength={10}
                maxLength={128}
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
                placeholder={editingId ? "Leave blank to keep current password" : "Minimum 10 characters"}
                autoComplete="new-password"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 pr-12 outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>

          <div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Sidebar permissions</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Select only the sections this employee should access.
                </p>
              </div>
              <span className="text-xs font-semibold text-blue-700">
                {form.permissions.length} selected
              </span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {permissionOptions.map((permission) => (
                <label
                  key={permission.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition ${
                    form.permissions.includes(permission.id)
                      ? "border-blue-300 bg-blue-50 text-blue-800"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={form.permissions.includes(permission.id)}
                    onChange={() => togglePermission(permission.id)}
                    className="h-4 w-4 accent-blue-600"
                  />
                  {permission.label}
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-5">
            <button
              type="submit"
              disabled={saving || form.permissions.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save size={17} />
              {saving ? "Saving..." : editingId ? "Save Changes" : "Create Employee"}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-5 flex items-center gap-3">
          <span className="rounded-xl bg-violet-50 p-2.5 text-violet-600">
            <Users size={20} />
          </span>
          <div>
            <h2 className="font-bold text-slate-900">Employee Accounts</h2>
            <p className="mt-1 text-sm text-slate-500">
              {employees.length} account{employees.length === 1 ? "" : "s"} created
            </p>
          </div>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-slate-400">Loading employee accounts...</p>
        ) : employees.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 py-10 text-center">
            <ShieldCheck className="mx-auto text-slate-300" size={30} />
            <p className="mt-3 text-sm font-semibold text-slate-700">No employee accounts yet</p>
            <p className="mt-1 text-xs text-slate-400">Create your first employee account above.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {employees.map((employee) => (
              <div key={employee.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-slate-900">{employee.name}</h3>
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        employee.active
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}>
                        {employee.active ? "Active" : "Disabled"}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-500">@{employee.username}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {employee.permissions.map((permission) => (
                        <span key={permission} className="rounded-lg bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700">
                          {permissionOptions.find((item) => item.id === permission)?.label || permission}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex shrink-0 gap-2">
                    <button
                      onClick={() => startEdit(employee)}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => void toggleStatus(employee)}
                      className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold ${
                        employee.active
                          ? "border border-red-200 text-red-600 hover:bg-red-50"
                          : "border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                      }`}
                    >
                      {employee.active ? <Ban size={13} /> : <CheckCircle2 size={13} />}
                      {employee.active ? "Disable" : "Reactivate"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
