"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Search, RefreshCw, Plus, Pencil, Trash2, X, BookOpen,
  FileText, Star, ImagePlus, Save, Eye, EyeOff, UploadCloud,
} from "lucide-react";

type Blog = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  category: string;
  author: string;
  readTime: string;
  coverImage: string;
  content: string[];
  tags: string[];
  status: "draft" | "published";
  editorChoice?: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
  publishedAt?: string | null;
};

const blank = {
  title: "",
  slug: "",
  excerpt: "",
  category: "Global Opportunities",
  author: "Gonn'a Global",
  readTime: "5 min read",
  coverImage: "",
  content: [""],
  tags: "",
};

type BlogForm = typeof blank;

const input =
  "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const cloudinaryUrl =
  "https://api.cloudinary.com/v1_1/dch6dxstp/image/upload";

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function dateLabel(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export default function BlogsModule() {
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<BlogForm>(blank);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  const loadBlogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/blogs", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load articles.");
      setBlogs(data.blogs ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load articles.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBlogs();
    fetch("/api/admin/login", { cache: "no-store" })
      .then((response) => setIsSuperAdmin(response.ok))
      .catch(() => setIsSuperAdmin(false));
  }, [loadBlogs]);

  const published = blogs.filter((blog) => blog.status === "published").length;
  const drafts = blogs.filter((blog) => blog.status === "draft").length;
  const featured = blogs.filter((blog) => blog.editorChoice).length;

  const visibleBlogs = useMemo(() => {
    const query = search.toLowerCase().trim();
    return blogs.filter((blog) => {
      const matchesFilter =
        filter === "all" ||
        (filter === "published" && blog.status === "published") ||
        (filter === "draft" && blog.status === "draft") ||
        (filter === "featured" && blog.editorChoice);
      const matchesSearch =
        !query ||
        [blog.title, blog.category, blog.author, blog.slug]
          .some((value) => value?.toLowerCase().includes(query));
      return matchesFilter && matchesSearch;
    });
  }, [blogs, filter, search]);

  function setField<K extends keyof BlogForm>(key: K, value: BlogForm[K]) {
    setForm((old) => ({ ...old, [key]: value }));
  }

  function resetForm() {
    setForm(blank);
    setEditingId(null);
    setImageFile(null);
  }

  function openCreate() {
    resetForm();
    setError("");
    setMessage("");
    setShowForm(true);
  }

  function openEdit(blog: Blog) {
    setEditingId(blog.id);
    setForm({
      title: blog.title || "",
      slug: blog.slug || "",
      excerpt: blog.excerpt || "",
      category: blog.category || "General",
      author: blog.author || "Gonn'a Global",
      readTime: blog.readTime || "5 min read",
      coverImage: blog.coverImage || "",
      content: blog.content?.length ? blog.content : [""],
      tags: blog.tags?.join(", ") || "",
    });
    setImageFile(null);
    setError("");
    setMessage("");
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveArticle(event: FormEvent<HTMLFormElement>, status: "draft" | "published") {
    event.preventDefault();
    if (!form.title.trim() || !form.excerpt.trim() || !form.content.some((p) => p.trim())) {
      setError("Please provide a title, excerpt and at least one content paragraph.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      let coverImage = form.coverImage;

      if (imageFile) {
        setUploading(true);
        const uploadData = new FormData();
        uploadData.append("file", imageFile);
        uploadData.append("upload_preset", "goglobal-opportunities");

        const uploadResponse = await fetch(cloudinaryUrl, {
          method: "POST",
          body: uploadData,
        });
        const uploaded = await uploadResponse.json();
        if (!uploadResponse.ok || !uploaded.secure_url) {
          throw new Error("Cover image upload failed.");
        }
        coverImage = uploaded.secure_url;
        setUploading(false);
      }

      const payload = {
        title: form.title.trim(),
        slug: slugify(form.slug || form.title),
        excerpt: form.excerpt.trim(),
        category: form.category.trim(),
        author: form.author.trim(),
        readTime: form.readTime.trim(),
        coverImage,
        content: form.content.map((paragraph) => paragraph.trim()).filter(Boolean),
        tags: form.tags.split(",").map((tag) => tag.trim()).filter(Boolean),
        status,
      };

      const response = await fetch("/api/blogs", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { ...payload, id: editingId } : payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save article.");

      setMessage(status === "published" ? "Article published successfully." : "Draft saved successfully.");
      resetForm();
      setShowForm(false);
      await loadBlogs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save article.");
    } finally {
      setSaving(false);
      setUploading(false);
    }
  }

  async function changeStatus(blog: Blog, status: "draft" | "published") {
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/blogs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: blog.id, status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update status.");
      setMessage(status === "published" ? "Article published." : "Article moved to drafts.");
      await loadBlogs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update status.");
    }
  }

  async function setEditorChoice(blog: Blog) {
    if (!isSuperAdmin) return;
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/blogs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "editor-choice", id: blog.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not set Editor's Choice.");
      setMessage("Editor's Choice updated.");
      await loadBlogs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update Editor's Choice.");
    }
  }

  async function deleteArticle(blog: Blog) {
    if (!window.confirm(`Delete "${blog.title}" permanently? This cannot be undone.`)) return;
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/blogs?id=${encodeURIComponent(blog.id)}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not delete article.");
      setMessage("Article deleted.");
      await loadBlogs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete article.");
    }
  }

  const stats = [
    { label: "Total Articles", value: blogs.length, icon: BookOpen },
    { label: "Published", value: published, icon: Eye },
    { label: "Drafts", value: drafts, icon: FileText },
    { label: "Editor's Choice", value: featured, icon: Star },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Blogs Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage articles published on the Gonn'a Global website.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => void loadBlogs()} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700">
            <RefreshCw size={16} /> Refresh
          </button>
          <button onClick={openCreate} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
            <Plus size={17} /> Create Article
          </button>
        </div>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {message && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((item) => (
          <div key={item.label} className="rounded-2xl border border-slate-200 bg-white p-5">
            <item.icon size={20} className="text-blue-600" />
            <p className="mt-4 text-sm text-slate-500">{item.label}</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{item.value}</p>
          </div>
        ))}
      </div>

      {showForm && (
        <form onSubmit={(event) => {
          const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
          const status = submitter?.value === "published" ? "published" : "draft";
          void saveArticle(event, status);
        }} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">{editingId ? "Edit Article" : "Create Article"}</h2>
              <p className="mt-1 text-xs text-slate-500">Write and prepare your article for publication.</p>
            </div>
            <button type="button" onClick={() => { setShowForm(false); resetForm(); }} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={19} /></button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="text-sm font-semibold text-slate-700 md:col-span-2">Article title
              <input className={input} value={form.title} onChange={(e) => { setField("title", e.target.value); if (!editingId) setField("slug", slugify(e.target.value)); }} placeholder="Enter article title" required />
            </label>
            <label className="text-sm font-semibold text-slate-700">URL slug
              <input className={input} value={form.slug} onChange={(e) => setField("slug", slugify(e.target.value))} placeholder="article-url-slug" required />
            </label>
            <label className="text-sm font-semibold text-slate-700">Category
              <select className={input} value={form.category} onChange={(e) => setField("category", e.target.value)}>
                {["Global Opportunities", "Career Growth", "Internships", "Scholarships", "Skills & Learning", "Student Stories", "General"].map((category) => <option key={category}>{category}</option>)}
              </select>
            </label>
            <label className="text-sm font-semibold text-slate-700 md:col-span-2">Short excerpt
              <textarea className={input} rows={3} value={form.excerpt} onChange={(e) => setField("excerpt", e.target.value)} placeholder="A short introduction displayed on the blog listing..." required />
            </label>
            <label className="text-sm font-semibold text-slate-700">Author
              <input className={input} value={form.author} onChange={(e) => setField("author", e.target.value)} />
            </label>
            <label className="text-sm font-semibold text-slate-700">Reading time
              <input className={input} value={form.readTime} onChange={(e) => setField("readTime", e.target.value)} placeholder="5 min read" />
            </label>
            <label className="text-sm font-semibold text-slate-700 md:col-span-2">Tags (comma separated)
              <input className={input} value={form.tags} onChange={(e) => setField("tags", e.target.value)} placeholder="internships, global opportunities, students" />
            </label>
          </div>

          <div>
            <label className="text-sm font-semibold text-slate-700">Cover image</label>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
              <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                <ImagePlus size={17} /> Choose image
                <input type="file" accept="image/*" className="hidden" onChange={(e) => setImageFile(e.target.files?.[0] || null)} />
              </label>
              <span className="text-xs text-slate-500">{imageFile?.name || (form.coverImage ? "Existing cover image selected" : "No image selected")}</span>
            </div>
            {form.coverImage && !imageFile && <img src={form.coverImage} alt="Current cover" className="mt-3 h-36 w-56 rounded-xl object-cover" />}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-slate-700">Article content</label>
              <button type="button" onClick={() => setField("content", [...form.content, ""])} className="text-xs font-semibold text-blue-600">+ Add paragraph</button>
            </div>
            {form.content.map((paragraph, index) => (
              <div key={index} className="flex gap-2">
                <textarea className={input + " mt-0"} rows={5} value={paragraph} onChange={(e) => setField("content", form.content.map((item, i) => i === index ? e.target.value : item))} placeholder={`Paragraph ${index + 1}...`} />
                {form.content.length > 1 && <button type="button" onClick={() => setField("content", form.content.filter((_, i) => i !== index))} className="self-start rounded-lg p-2 text-red-500 hover:bg-red-50"><X size={17} /></button>}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={() => { setShowForm(false); resetForm(); }} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600">Cancel</button>
            <button type="submit" name="status" value="draft" disabled={saving || uploading} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50">
              <Save size={16} /> {saving ? "Saving..." : "Save Draft"}
            </button>
            <button type="submit" name="status" value="published" disabled={saving || uploading} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
              <UploadCloud size={16} /> {uploading ? "Uploading..." : saving ? "Publishing..." : "Publish Article"}
            </button>
          </div>
        </form>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {["all", "published", "draft", "featured"].map((value) => (
              <button key={value} onClick={() => setFilter(value)} className={`rounded-lg px-3 py-2 text-xs font-semibold capitalize ${filter === value ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>{value === "featured" ? "Editor's Choice" : value}</button>
            ))}
          </div>
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 sm:w-64" placeholder="Search articles..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">Loading articles...</div>
        ) : visibleBlogs.length === 0 ? (
          <div className="p-12 text-center">
            <BookOpen size={32} className="mx-auto text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">No articles found</p>
            <p className="mt-1 text-xs text-slate-500">Create your first article to get started.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {visibleBlogs.map((blog) => (
              <div key={blog.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                {blog.coverImage ? <img src={blog.coverImage} alt="" className="h-20 w-full rounded-xl object-cover sm:w-28" /> : <div className="flex h-20 w-full items-center justify-center rounded-xl bg-slate-100 sm:w-28"><ImagePlus className="text-slate-400" /></div>}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-slate-900">{blog.title}</h3>
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${blog.status === "published" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{blog.status}</span>
                    {blog.editorChoice && <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700"><Star size={11} /> Editor's Choice</span>}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500">{blog.excerpt}</p>
                  <p className="mt-2 text-[11px] text-slate-400">{blog.category} · {blog.author} · Updated {dateLabel(blog.updatedAt)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button onClick={() => openEdit(blog)} title="Edit" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"><Pencil size={15} /></button>
                  {blog.status === "draft" ? (
                    <button onClick={() => void changeStatus(blog, "published")} title="Publish" className="rounded-lg border border-emerald-200 p-2 text-emerald-700 hover:bg-emerald-50"><Eye size={15} /></button>
                  ) : (
                    <button onClick={() => void changeStatus(blog, "draft")} title="Unpublish" className="rounded-lg border border-amber-200 p-2 text-amber-700 hover:bg-amber-50"><EyeOff size={15} /></button>
                  )}
                  {isSuperAdmin && blog.status === "published" && (
                    <button onClick={() => void setEditorChoice(blog)} title="Set Editor's Choice" className={`rounded-lg border p-2 ${blog.editorChoice ? "border-blue-300 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-500 hover:bg-slate-50"}`}><Star size={15} /></button>
                  )}
                  <button onClick={() => void deleteArticle(blog)} title="Delete" className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50"><Trash2 size={15} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
