import { connection } from "next/server";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { verifyAdmin } from "@/lib/admin-auth";
import { verifyAdminOrEmployee, verifyEmployee } from "@/lib/employee-auth";

import dynamic from "next/dynamic";

const StudentsModule = dynamic(() => import("@/components/students-module"));
const InstitutionsModule = dynamic(() => import("@/components/institutions-module"));
const MentorsModule = dynamic(() => import("@/components/mentors-module"));
const EventsModule = dynamic(() => import("@/components/events-module"));
const AnalyticsModule = dynamic(() => import("@/components/analytics-module"));
const AnnouncementsModule = dynamic(() => import("@/components/announcements-module"));
const BlogsModule = dynamic(() => import("@/components/blogs-module"));
const SubscriptionsModule = dynamic(() => import("@/components/subscriptions-module"));
const SettingsModule = dynamic(() => import("@/components/settings-module"));
const EmployeeLoginDetailsModule = dynamic(() => import("@/components/employee-login-details-module"));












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
  blogs: {
    title: "Blogs Management",
    description: "Create, edit, publish and manage Gonn’a Global articles.",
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
    blogs: "blogs",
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
    ["settings", "employee-login-details"].includes(module)
  ) {
    try {
      await verifyAdmin(request);
    } catch {
      redirect("/");
    }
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

  if (module === "blogs") {
    return <BlogsModule />;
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
