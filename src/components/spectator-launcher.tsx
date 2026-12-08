"use client";

import { useState } from "react";

type Role = "student" | "mentor" | "institution";

const roles = [
  { title: "Student", description: "Preview the platform as a student.", icon: "♙", role: "student" as Role },
  { title: "Mentor", description: "Preview the platform as a mentor.", icon: "♧", role: "mentor" as Role },
  { title: "Institution", description: "Preview the platform as an institution.", icon: "▦", role: "institution" as Role },
];

export default function SpectatorLauncher() {
  const [loading, setLoading] = useState<Role | null>(null);
  const [error, setError] = useState("");

  async function launch(role: Role) {
    setError("");

    const previewWindow = window.open("about:blank", "_blank");
    if (!previewWindow) {
      setError("Please allow pop-ups to open the preview.");
      return;
    }

    setLoading(role);

    try {
      const response = await fetch("/api/spectator/launch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ role }),
      });

      const data = await response.json();

      if (!response.ok || !data.success || !data.ticket) {
        throw new Error(data.error || "Unable to launch preview.");
      }

      const baseUrl =
        process.env.NEXT_PUBLIC_SPECTATOR_MAIN_SITE_URL ||
        "http://localhost:3001";

      const target = new URL("/spectator/consume", baseUrl);
      target.searchParams.set("ticket", data.ticket);
      previewWindow.location.href = target.toString();
    } catch (err) {
      previewWindow.close();
      setError(err instanceof Error ? err.message : "Unable to launch preview.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-5 md:grid-cols-3">
        {roles.map((item) => (
          <div key={item.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-2xl text-blue-700">
              {item.icon}
            </div>
            <h2 className="mt-5 text-lg font-bold text-slate-900">{item.title}</h2>
            <p className="mt-2 min-h-10 text-sm text-slate-500">{item.description}</p>
            {item.role ? (
              <button
                type="button"
                disabled={loading !== null}
                onClick={() => launch(item.role!)}
                className="mt-5 w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
              >
                {loading === item.role ? "Preparing preview…" : `Preview as ${item.title}`}
              </button>
            ) : (
              <div className="mt-5 rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold text-slate-400">
                Coming in next phase
              </div>
            )}
          </div>
        ))}
      </div>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      <p className="text-xs text-slate-500">Read-only preview. No real user account is impersonated or modified.</p>
    </div>
  );
}
