import { connection } from "next/server";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { verifyAdmin } from "@/lib/admin-auth";
import { verifyAdminOrEmployee, verifyEmployee } from "@/lib/employee-auth";
import SpectatorLauncher from "@/components/spectator-launcher";
import StudentsModule from "@/components/students-module";
import InstitutionsModule from "@/components/institutions-module";
import MentorsModule from "@/components/mentors-module";
import EventsModule from "@/components/events-module";
import AnalyticsModule from "@/components/analytics-module";
import AnnouncementsModule from "@/components/announcements-module";
import SubscriptionsModule from "@/components/subscriptions-module";
import SettingsModule from "@/components/settings-module";
import EmployeeLoginDetailsModule from "@/components/employee-login-details-module";

export const instant = false;

const modules: Record<string, { title: string; description: string }> = {
  institutions: {
    title: "Institutions",
    description: "Institution account management and trial status.",
  },
  mentors: {
    title: "Mentors",
    description: "Mentor profiles and mentorship operations.",
  },
  events: {
    title: "Events",
    description: "Platform event management.",
  },
  subscriptions: {
    title: "Subscriptions & Payments",
    description: "Subscription plans, payment records and billing.",
  },
  analytics: {
    title: "Analytics & Reports",
    description: "Platform analytics and reports.",
  },
  announcements: {
    title: "Announcements",
    description: "Platform-wide announcement management.",
  },
  "employee-login-details": {
    title: "Employee Login Details",
    description: "Manage employee login details and access.",
  },
  settings: {
    title: "Settings",
    description: "Super Admin configuration and platform settings.",
  },
};

export default async function ModulePage({

  params,
}: {
  params: Promise<{ module: string }>;
}) {
  await connection();

  const { module } = await params;

  const incomingHeaders = await headers();
  const request = new Request("http://localhost/", {
    headers: {
      cookie: incomingHeaders.get("cookie") || "",
    },
  });

  const employeePermissionByModule = {
    students: "students",
    institutions: "institutions",
    mentors: "mentors",
    events: "events",
    subscriptions: "subscriptions",
    analytics: "analytics",
    announcements: "announcements",
  } as const;

  const requiredPermission =
    employeePermissionByModule[
      module as keyof typeof employeePermissionByModule
    ];

  if (requiredPermission) {
    try {
      await verifyAdminOrEmployee(request, requiredPermission);
    } catch {
      const employee = await verifyEmployee(request).catch(() => null);
      if (!employee) redirect("/");

      const firstAllowed = (
        Object.values(employeePermissionByModule) as Array<
          (typeof employee.permissions)[number]
        >
      ).find((permission) => employee.permissions.includes(permission));

      if (firstAllowed) redirect(`/${firstAllowed}`);
      redirect("/");
    }
  } else if (
    ["settings", "employee-login-details", "spectator-mode"].includes(module)
  ) {
    try {
      await verifyAdmin(request);
    } catch {
      redirect("/");
    }
  }


  if (module === "spectator-mode") {
    return (
      <section className="space-y-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">
            Platform management
          </p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
            Spectator Mode
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Preview the platform from different user perspectives.
          </p>
        </div>
        <SpectatorLauncher />
      </section>
    );
  }

  if (module === "students") {
    return <StudentsModule />;
  }

  if (module === "institutions") {
    return <InstitutionsModule />;
  }

  if (module === "mentors") {
    return <MentorsModule />;
  }

  if (module === "events") {
    return <EventsModule />;
  }

  if (module === "analytics") {
    return <AnalyticsModule />;
  }

  if (module === "announcements") {
    return <AnnouncementsModule />;
  }

  if (module === "subscriptions") {
    return <SubscriptionsModule />;
  }

  if (module === "employee-login-details") {
    return <EmployeeLoginDetailsModule />;
  }

  if (module === "settings") {
    return <SettingsModule />;
  }

  const item = modules[module];

  if (!item) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-8">
        <h1 className="text-2xl font-bold">Module not found</h1>
        <Link href="/" className="mt-4 inline-block text-sm font-semibold text-blue-700">
          Return to overview →
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">
        Super Admin module
      </p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight">{item.title}</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500">
        {item.description}
      </p>
      <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5">
        <p className="font-semibold text-slate-800">Module setup pending</p>
        <p className="mt-1 text-sm leading-6 text-slate-500">
          This module will be connected to verified platform records and protected
          admin operations before management actions are enabled.
        </p>
      </div>
      <Link href="/" className="mt-7 inline-block text-sm font-semibold text-blue-700">
        ← Back to overview
      </Link>
    </section>
  );
}
