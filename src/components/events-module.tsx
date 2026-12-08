"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Search, RefreshCw, CalendarDays, Globe, Clock, Archive,
  AlertCircle, Plus, Pencil, Trash2, X, ImagePlus, MapPin,
} from "lucide-react";

type EventRecord = {
  id: string;
  title?: string;
  organization?: string;
  description?: string;
  posterUrl?: string;
  mode?: string;
  location?: string;
  deadline?: string;
  eventDate?: string;
  startTime?: string;
  endTime?: string;
  eligibility?: string;
  responsibilities?: string;
  benefits?: string;
  applicationLink?: string;
  locationRegion?: string;
  funding?: string;
  status?: string;
  createdAt?: string | null;
};

const blank = {
  title: "",
  organization: "",
  description: "",
  location: "",
  mode: "Online",
  eventDate: "",
  startTime: "",
  endTime: "",
  deadline: "",
  eligibility: "Student",
  responsibilities: "",
  benefits: "",
  applicationLink: "",
  locationRegion: "Anywhere",
  funding: "Free to Participate",
  status: "active",
};

type EventForm = typeof blank;

const input =
  "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const cloudinaryUrl =
  "https://api.cloudinary.com/v1_1/dch6dxstp/image/upload";

function formatDate(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

function Status({ status }: { status?: string }) {
  const value = status || "unknown";
  const styles: Record<string, string> = {
    active: "bg-emerald-50 text-emerald-700",
    draft: "bg-amber-50 text-amber-700",
    archived: "bg-slate-100 text-slate-600",
  };

  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${styles[value] || styles.archived}`}>
      {value.charAt(0).toUpperCase() + value.slice(1)}
    </span>
  );
}

export default function EventsModule() {
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<EventForm>(blank);
  const [poster, setPoster] = useState<File | null>(null);
  const [posterUrl, setPosterUrl] = useState("");

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/events", { cache: "no-store" });
      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Unable to load events");
      setEvents(data.events ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load events");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  function setField(key: keyof EventForm, value: string) {
    setForm((old) => ({ ...old, [key]: value }));
  }

  function resetForm() {
    setForm(blank);
    setPoster(null);
    setPosterUrl("");
    setEditingId(null);
  }

  function openCreate() {
    resetForm();
    setError("");
    setMessage("");
    setShowForm(true);
  }

  function openEdit(event: EventRecord) {
    setEditingId(event.id);
    setForm({
      ...blank,
      title: event.title || "",
      organization: event.organization || "",
      description: event.description || "",
      location: event.location || "",
      mode: event.mode || "Online",
      eventDate: event.eventDate || "",
      startTime: event.startTime || "",
      endTime: event.endTime || "",
      deadline: event.deadline || "",
      eligibility: event.eligibility || "Open to All",
      responsibilities: event.responsibilities || "",
      benefits: event.benefits || "",
      applicationLink: event.applicationLink || "",
      locationRegion: event.locationRegion || "Anywhere",
      funding: event.funding || "Free to Participate",
      status: event.status || "active",
    });
    setPoster(null);
    setPosterUrl(event.posterUrl || "");
    setError("");
    setMessage("");
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveEvent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!form.title.trim() || !form.organization.trim() || !form.description.trim()) {
      setError("Please complete the event title, organizer and description.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      let finalPosterUrl = posterUrl;

      if (poster) {
        const data = new FormData();
        data.append("file", poster);
        data.append("upload_preset", "goglobal-opportunities");

        const response = await fetch(cloudinaryUrl, {
          method: "POST",
          body: data,
        });

        if (!response.ok) throw new Error("Poster upload failed. Try another image.");

        const uploaded = await response.json();
        if (!uploaded.secure_url) {
          throw new Error("Cloudinary did not return a poster URL.");
        }

        finalPosterUrl = uploaded.secure_url;
      }

      const payload = {
        ...form,
        title: form.title.trim(),
        organization: form.organization.trim(),
        description: form.description.trim(),
        posterUrl: finalPosterUrl,
        type: "event",
        category: "Events",
        status: form.status,
        postedByType: "admin",
        postedByLabel: "Admin",
      };

      const response = await fetch("/api/events", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { ...payload, id: editingId } : payload),
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save event.");

      setMessage(editingId ? "Event updated successfully." : "Event created successfully.");
      resetForm();
      setShowForm(false);
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save event.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteEvent(id: string) {
    if (!window.confirm("Delete this event permanently? This cannot be undone.")) return;

    setError("");
    setMessage("");

    try {
      const response = await fetch(`/api/events?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const result = await response.json();

      if (!response.ok) throw new Error(result.error || "Could not delete event.");

      setMessage("Event deleted successfully.");
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete event.");
    }
  }

  async function changeStatus(event: EventRecord, status: string) {
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/events", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: event.id, status }),
      });
      const result = await response.json();

      if (!response.ok) throw new Error(result.error || "Could not update event.");

      setMessage(`Event ${status === "active" ? "published" : status} successfully.`);
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update event.");
    }
  }

  const stats = useMemo(() => ({
    total: events.length,
    active: events.filter((e) => e.status === "active").length,
    drafts: events.filter((e) => e.status === "draft").length,
    archived: events.filter((e) => e.status === "archived").length,
  }), [events]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return events.filter((event) => {
      const matchesSearch =
        !query ||
        (event.title ?? "").toLowerCase().includes(query) ||
        (event.organization ?? "").toLowerCase().includes(query) ||
        (event.location ?? "").toLowerCase().includes(query);

      const matchesFilter = filter === "all" || event.status === filter;
      return matchesSearch && matchesFilter;
    });
  }, [events, search, filter]);

  const cards = [
    { label: "Total events", value: stats.total, icon: CalendarDays },
    { label: "Published", value: stats.active, icon: Globe },
    { label: "Drafts", value: stats.drafts, icon: Clock },
    { label: "Archived", value: stats.archived, icon: Archive },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">
            Platform management
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Events
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create, publish and manage events on Gonn&apos;a Global.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => void loadEvents()}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
          <button
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            <Plus size={17} />
            Create Event
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">{label}</p>
              <span className="rounded-xl bg-blue-50 p-2 text-blue-700">
                <Icon size={18} />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums text-slate-900">
              {loading ? "—" : value.toLocaleString()}
            </p>
          </div>
        ))}
      </div>

      {message && (
        <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">
          {message}
        </p>
      )}
      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {showForm && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="mb-6 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
                Event management
              </p>
              <h2 className="mt-1 text-xl font-bold text-slate-900">
                {editingId ? "Edit Event" : "Create New Event"}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => { setShowForm(false); resetForm(); setError(""); }}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              aria-label="Close form"
            >
              <X size={20} />
            </button>
          </div>

          <form onSubmit={saveEvent} className="space-y-6">
            <div>
              <h3 className="mb-3 text-sm font-semibold text-slate-800">Basic information</h3>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="block text-sm font-medium text-slate-700">
                  Event title *
                  <input required value={form.title} onChange={(e) => setField("title", e.target.value)} className={input} placeholder="e.g. Global Student Summit 2027" />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Organizer *
                  <input required value={form.organization} onChange={(e) => setField("organization", e.target.value)} className={input} placeholder="Organization or institution name" />
                </label>
                <label className="block text-sm font-medium text-slate-700 md:col-span-2">
                  Description *
                  <textarea required rows={5} value={form.description} onChange={(e) => setField("description", e.target.value)} className={input} placeholder="Describe the event, its purpose and what participants can expect..." />
                </label>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-5">
              <h3 className="mb-3 text-sm font-semibold text-slate-800">Event schedule and venue</h3>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <label className="block text-sm font-medium text-slate-700">
                  Event date
                  <input type="date" value={form.eventDate} onChange={(e) => setField("eventDate", e.target.value)} className={input} />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Start time
                  <input type="time" value={form.startTime} onChange={(e) => setField("startTime", e.target.value)} className={input} />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  End time
                  <input type="time" value={form.endTime} onChange={(e) => setField("endTime", e.target.value)} className={input} />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Event mode *
                  <select required value={form.mode} onChange={(e) => setField("mode", e.target.value)} className={input}>
                    {["Online", "On-site", "Hybrid"].map((x) => <option key={x}>{x}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Venue / Location
                  <input value={form.location} onChange={(e) => setField("location", e.target.value)} className={input} placeholder="City, venue or online" />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Application deadline
                  <input type="date" value={form.deadline} onChange={(e) => setField("deadline", e.target.value)} className={input} />
                </label>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-5">
              <h3 className="mb-3 text-sm font-semibold text-slate-800">Registration and participation</h3>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="block text-sm font-medium text-slate-700">
                  Registration URL
                  <input type="url" value={form.applicationLink} onChange={(e) => setField("applicationLink", e.target.value)} className={input} placeholder="https://..." />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Participation fee
                  <select value={form.funding} onChange={(e) => setField("funding", e.target.value)} className={input}>
                    {["Free to Participate", "Paid Registration", "Fully Funded", "Partially Funded"].map((x) => <option key={x}>{x}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Eligibility
                  <select value={form.eligibility} onChange={(e) => setField("eligibility", e.target.value)} className={input}>
                    {["Student", "Mentor", "Institution", "Open to All"].map((x) => <option key={x}>{x}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Region
                  <select value={form.locationRegion} onChange={(e) => setField("locationRegion", e.target.value)} className={input}>
                    {["Anywhere", "Asia", "Europe", "Africa", "North America", "South America", "Australia", "Others"].map((x) => <option key={x}>{x}</option>)}
                  </select>
                </label>
                <label className="block text-sm font-medium text-slate-700 md:col-span-2">
                  Benefits / What participants gain
                  <textarea rows={3} value={form.benefits} onChange={(e) => setField("benefits", e.target.value)} className={input} placeholder="Certificates, networking, prizes, learning opportunities..." />
                </label>
                <label className="block text-sm font-medium text-slate-700 md:col-span-2">
                  Additional details
                  <textarea rows={3} value={form.responsibilities} onChange={(e) => setField("responsibilities", e.target.value)} className={input} placeholder="Additional instructions or participation requirements..." />
                </label>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-5">
              <h3 className="mb-3 text-sm font-semibold text-slate-800">Event poster</h3>
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
                <label className="flex cursor-pointer items-center gap-3 text-sm font-medium text-slate-700">
                  <ImagePlus size={22} className="text-blue-600" />
                  <span>
                    Select event poster
                    <span className="mt-1 block text-xs font-normal text-slate-500">Choose an image to upload through Cloudinary.</span>
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => setPoster(e.target.files?.[0] || null)}
                  />
                </label>

                {poster && (
                  <p className="mt-3 text-xs text-slate-600">Selected: {poster.name}</p>
                )}

                {poster && (
                  <img
                    src={URL.createObjectURL(poster)}
                    alt="Selected event poster preview"
                    className="mt-3 max-h-56 rounded-lg border object-contain"
                  />
                )}

                {!poster && posterUrl && (
                  <div className="mt-3">
                    <img src={posterUrl} alt="Current event poster" className="max-h-56 rounded-lg border object-contain" />
                    <button type="button" onClick={() => setPosterUrl("")} className="mt-2 text-xs font-semibold text-red-600">
                      Remove current poster
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-5">
              <h3 className="mb-3 text-sm font-semibold text-slate-800">Publishing</h3>
              <label className="block max-w-sm text-sm font-medium text-slate-700">
                Event status
                <select value={form.status} onChange={(e) => setField("status", e.target.value)} className={input}>
                  <option value="active">Publish event</option>
                  <option value="draft">Save as draft</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-5">
              <button type="submit" disabled={saving} className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                {saving ? "Saving..." : editingId ? "Save Changes" : form.status === "draft" ? "Save Draft" : "Publish Event"}
              </button>
              <button type="button" onClick={() => { setShowForm(false); resetForm(); }} className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search event or organizer..."
              className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <select value={filter} onChange={(e) => setFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500">
            <option value="all">All events</option>
            <option value="active">Published</option>
            <option value="draft">Drafts</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        {error && !showForm ? (
          <div className="flex items-start gap-3 p-6 text-sm text-red-700">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Could not load events</p>
              <p className="mt-1">{error}</p>
            </div>
          </div>
        ) : loading ? (
          <div className="p-12 text-center text-sm text-slate-500">Loading events...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <CalendarDays size={30} className="mx-auto text-slate-300" />
            <p className="mt-3 font-semibold text-slate-700">No events found</p>
            <p className="mt-1 text-sm text-slate-500">Create an event or change your search and filter.</p>
            <button onClick={openCreate} className="mt-4 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white">
              Create your first event
            </button>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Event</th>
                    <th className="px-5 py-3 font-semibold">Organizer</th>
                    <th className="px-5 py-3 font-semibold">Date / Venue</th>
                    <th className="px-5 py-3 font-semibold">Deadline</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((event) => (
                    <tr key={event.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          {event.posterUrl && (
                            <img src={event.posterUrl} alt="" className="h-12 w-12 rounded-lg border object-cover" />
                          )}
                          <div>
                            <p className="font-semibold text-slate-900">{event.title || "Untitled event"}</p>
                            <p className="mt-1 text-xs text-slate-400">Created {formatDate(event.createdAt)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-slate-600">{event.organization || "—"}</td>
                      <td className="px-5 py-4">
                        <p className="text-slate-700">{formatDate(event.eventDate)}</p>
                        <p className="mt-1 text-xs text-slate-400">{event.mode || "—"} · {event.location || "—"}</p>
                      </td>
                      <td className="px-5 py-4 text-slate-600">{formatDate(event.deadline)}</td>
                      <td className="px-5 py-4"><Status status={event.status} /></td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          <button onClick={() => openEdit(event)} title="Edit event" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50">
                            <Pencil size={15} />
                          </button>
                          {event.status === "archived" ? (
                            <button onClick={() => void changeStatus(event, "active")} title="Publish event" className="rounded-lg border border-emerald-200 px-2.5 py-2 text-xs font-semibold text-emerald-700">
                              Publish
                            </button>
                          ) : (
                            <button onClick={() => void changeStatus(event, "archived")} title="Archive event" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50">
                              <Archive size={15} />
                            </button>
                          )}
                          <button onClick={() => void deleteEvent(event.id)} title="Delete event" className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50">
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 md:hidden">
              {filtered.map((event) => (
                <article key={event.id} className="space-y-3 p-4">
                  <div className="flex items-start gap-3">
                    {event.posterUrl && (
                      <img src={event.posterUrl} alt="" className="h-16 w-16 shrink-0 rounded-lg border object-cover" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-900">{event.title || "Untitled event"}</p>
                      <p className="mt-1 text-xs text-slate-500">{event.organization || "Organizer not specified"}</p>
                      <div className="mt-2"><Status status={event.status} /></div>
                    </div>
                  </div>
                  <p className="flex items-center gap-2 text-xs text-slate-500">
                    <CalendarDays size={14} /> {formatDate(event.eventDate)}
                  </p>
                  <p className="flex items-center gap-2 text-xs text-slate-500">
                    <MapPin size={14} /> {[event.mode, event.location].filter(Boolean).join(" · ") || "Location not specified"}
                  </p>
                  <p className="text-xs text-slate-400">Registration deadline: {formatDate(event.deadline)}</p>
                  <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                    <button onClick={() => openEdit(event)} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold text-slate-700">
                      <Pencil size={13} /> Edit
                    </button>
                    <button onClick={() => void changeStatus(event, event.status === "archived" ? "active" : "archived")} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold text-slate-700">
                      <Archive size={13} /> {event.status === "archived" ? "Publish" : "Archive"}
                    </button>
                    <button onClick={() => void deleteEvent(event.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600">
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        {!loading && !error && (
          <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
            Showing {filtered.length} of {events.length} events
          </div>
        )}
      </section>
    </div>
  );
}
