import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import PromptCard, { renderPromptWithPlaceholders } from "./PromptCard";
import { useApi } from "../../../hooks/useApi";
import {
  Sparkles,
  TrendingUp,
  Clock,
  Flame,
  Search,
  Plus,
  X,
  Copy,
  Check,
  MessageCircle,
  Heart,
  Loader2,
  BookOpen,
} from "lucide-react";

const CATEGORIES = [
  "All",
  "Coding",
  "Career",
  "Writing",
  "Marketing",
  "Academic",
  "Business",
];

export default function CommunityPage() {
  const api = useApi();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("trending");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  const [templates, setTemplates] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Preview modal state
  const [previewTemplate, setPreviewTemplate] = useState(null);
  const [modalCopied, setModalCopied] = useState(false);

  // Share Prompt modal state
  const [showShareModal, setShowShareModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [shareError, setShareError] = useState("");
  const [formState, setFormState] = useState({
    title: "",
    category: "Coding",
    description: "",
    prompt: "",
    tags: "",
  });

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch templates from backend
  const fetchTemplates = useCallback(async () => {
    try {
      setIsLoading(true);
      const params = new URLSearchParams();
      params.set("sort", activeTab);
      if (selectedCategory !== "All") params.set("category", selectedCategory);
      if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());

      const res = await api.get(`/api/templates?${params.toString()}`);
      if (res.success) {
        setTemplates(res.templates || []);
      }
    } catch (err) {
      console.error("Failed to fetch community prompts:", err);
    } finally {
      setIsLoading(false);
    }
  }, [api, activeTab, selectedCategory, debouncedQuery]);

  useEffect(() => {
    fetchTemplates();
  }, [activeTab, selectedCategory, debouncedQuery]);

  // Escape closes active modal
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setPreviewTemplate(null);
        setShowShareModal(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Toggle Like in DB (with optimistic update)
  const handleToggleLike = async (id) => {
    setTemplates((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              liked: !t.liked,
              likes_count: t.liked
                ? Math.max(0, (t.likes_count || 0) - 1)
                : (t.likes_count || 0) + 1,
            }
          : t
      )
    );
    if (previewTemplate?.id === id) {
      setPreviewTemplate((prev) =>
        prev
          ? {
              ...prev,
              liked: !prev.liked,
              likes_count: prev.liked
                ? Math.max(0, (prev.likes_count || 0) - 1)
                : (prev.likes_count || 0) + 1,
            }
          : null
      );
    }

    try {
      const res = await api.post(`/api/templates/${id}/like`, {});
      if (res.success) {
        setTemplates((prev) =>
          prev.map((t) =>
            t.id === id
              ? { ...t, liked: res.liked, likes_count: res.likes_count }
              : t
          )
        );
      }
    } catch (err) {
      console.error("Failed to toggle like:", err);
      fetchTemplates();
    }
  };

  // Track usage and open directly in AI Chat with prefilled prompt
  const handleUseInChat = async (template) => {
    try {
      api.post(`/api/templates/${template.id}/use`, {}).catch(() => {});
    } finally {
      navigate("/ai/chat", {
        state: {
          prefillPrompt: template.prompt,
          templateTitle: template.title,
        },
      });
    }
  };

  // Delete own published prompt
  const handleDeletePrompt = async (id) => {
    if (!window.confirm("Delete this prompt from the community library?")) return;
    try {
      const res = await api.del(`/api/templates/${id}`);
      if (res.success) {
        setTemplates((prev) => prev.filter((t) => t.id !== id));
        if (previewTemplate?.id === id) setPreviewTemplate(null);
      }
    } catch (err) {
      console.error("Failed to delete prompt:", err);
      alert(err.message || "Could not delete prompt.");
    }
  };

  // Publish new community prompt
  const handleShareSubmit = async (e) => {
    e.preventDefault();
    setShareError("");

    if (!formState.title.trim() || !formState.prompt.trim()) {
      setShareError("Please provide both a title and prompt content.");
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await api.post("/api/templates", formState);
      if (res.success && res.template) {
        setTemplates((prev) => [res.template, ...prev]);
        setShowShareModal(false);
        setFormState({
          title: "",
          category: "Coding",
          description: "",
          prompt: "",
          tags: "",
        });
        setActiveTab("recent");
        setSelectedCategory("All");
      }
    } catch (err) {
      setShareError(err.message || "Failed to publish prompt.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyModal = async () => {
    if (!previewTemplate) return;
    try {
      await navigator.clipboard.writeText(previewTemplate.prompt);
      setModalCopied(true);
      setTimeout(() => setModalCopied(false), 1800);
    } catch (err) {
      console.error("Copy error:", err);
    }
  };

  return (
    <div className="h-full w-full bg-[#050812] text-white flex flex-col relative overflow-y-auto overflow-x-hidden no-scrollbar">
      {/* Background Ambience */}
      <div className="fixed top-[-10%] left-[20%] w-[700px] h-[350px] bg-violet-600/10 rounded-full blur-[150px] pointer-events-none z-0" />
      <div className="fixed bottom-[-10%] right-[10%] w-[550px] h-[400px] bg-indigo-600/10 rounded-full blur-[150px] pointer-events-none z-0" />

      <main className="flex-1 p-4 md:p-8 relative z-10 w-full max-w-7xl mx-auto">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8 pb-6 border-b border-[#1e2434]">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-300 text-[11px] font-bold uppercase tracking-widest mb-3">
              <Sparkles size={12} /> Promptix Community Hub
            </div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white mb-2">
              Community Prompt Library
            </h1>
            <p className="text-gray-400 text-sm max-w-2xl leading-relaxed">
              Discover battle-tested prompts & AI workflows shared by the Promptix community. Copy, customize placeholders, or launch directly inside AI Chat.
            </p>
          </div>

          <button
            onClick={() => setShowShareModal(true)}
            className="shrink-0 flex items-center gap-2 px-5 py-2.5 rounded-xl bg-linear-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-bold shadow-lg shadow-violet-600/25 transition-all cursor-pointer"
          >
            <Plus size={15} />
            <span>Share Prompt</span>
          </button>
        </div>

        {/* Search + Sort Controls */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 mb-5">
          {/* Search Input */}
          <div className="relative flex-1 max-w-lg">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search prompts by title, stack, or tag (e.g. sql, interview, react)..."
              className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-[#0B101A] border border-[#1e2434] focus:border-violet-500/50 outline-none text-xs text-white placeholder:text-gray-500 transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Sort Tabs */}
          <div className="flex items-center gap-1.5 bg-[#0B101A] p-1 rounded-xl border border-[#1e2434] self-start lg:self-auto">
            <button
              onClick={() => setActiveTab("trending")}
              className={`px-4 py-1.5 flex items-center gap-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === "trending"
                  ? "bg-violet-600/20 text-violet-300 border border-violet-500/30"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <TrendingUp size={13} /> Trending
            </button>
            <button
              onClick={() => setActiveTab("recent")}
              className={`px-4 py-1.5 flex items-center gap-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === "recent"
                  ? "bg-violet-600/20 text-violet-300 border border-violet-500/30"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <Clock size={13} /> Recent
            </button>
            <button
              onClick={() => setActiveTab("top")}
              className={`px-4 py-1.5 flex items-center gap-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === "top"
                  ? "bg-violet-600/20 text-violet-300 border border-violet-500/30"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <Flame size={13} /> Top Liked
            </button>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2 mb-7">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-all cursor-pointer ${
                  active
                    ? "bg-violet-500/20 border-violet-500/40 text-violet-200 shadow-sm"
                    : "bg-[#0B101A] border-[#1e2434] text-gray-400 hover:text-white hover:border-white/15"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Prompt Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 pb-16">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-64 rounded-2xl bg-[#0B101A]/70 border border-[#1e2434] p-5 animate-pulse flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="h-4 w-24 bg-white/5 rounded-full" />
                  <div className="h-5 w-3/4 bg-white/10 rounded-lg" />
                  <div className="h-20 w-full bg-white/5 rounded-xl" />
                </div>
                <div className="h-8 w-full bg-white/5 rounded-lg" />
              </div>
            ))}
          </div>
        ) : templates.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#1e2434] bg-[#0B101A]/50 p-14 text-center flex flex-col items-center justify-center my-6">
            <div className="w-14 h-14 rounded-2xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center mb-4">
              <BookOpen size={24} className="text-violet-400" />
            </div>
            <h3 className="text-lg font-bold text-white mb-1">
              No matching prompts found
            </h3>
            <p className="text-xs text-gray-400 max-w-md mb-5">
              Try clearing your search filter or be the first to contribute a prompt for this category.
            </p>
            <button
              onClick={() => {
                setSearchQuery("");
                setSelectedCategory("All");
              }}
              className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-200 cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 pb-16">
            {templates.map((tpl) => (
              <PromptCard
                key={tpl.id}
                template={tpl}
                onLike={handleToggleLike}
                onUseInChat={handleUseInChat}
                onPreview={setPreviewTemplate}
                onDelete={handleDeletePrompt}
              />
            ))}
          </div>
        )}
      </main>

      {/* ========================================================
          FULL PROMPT PREVIEW MODAL
          ======================================================== */}
      {previewTemplate && (
        <div
          onClick={() => setPreviewTemplate(null)}
          className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-[#0B101A] border border-[#1e2434] rounded-3xl p-6 shadow-2xl space-y-5 max-h-[90vh] flex flex-col"
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-violet-500/15 border border-violet-500/30 text-violet-300">
                    {previewTemplate.category}
                  </span>
                  <span className="text-xs text-gray-400">
                    by {previewTemplate.author_name || "Promptix Curated"}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-white">
                  {previewTemplate.title}
                </h2>
                {previewTemplate.description && (
                  <p className="text-xs text-gray-400 mt-1">
                    {previewTemplate.description}
                  </p>
                )}
              </div>

              <button
                onClick={() => setPreviewTemplate(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 no-scrollbar">
              <div className="flex items-center justify-between text-[11px] text-gray-400">
                <span className="uppercase tracking-wider font-semibold">
                  Prompt Template
                </span>
                <span>Replace highlighted [PLACEHOLDERS] before sending</span>
              </div>
              <div className="p-4 rounded-2xl bg-[#050812] border border-white/10 font-mono text-xs sm:text-[13px] text-gray-200 leading-relaxed whitespace-pre-wrap">
                {renderPromptWithPlaceholders(previewTemplate.prompt)}
              </div>

              {Array.isArray(previewTemplate.tags) &&
                previewTemplate.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {previewTemplate.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2.5 py-0.5 rounded-md bg-white/[0.04] border border-white/10 text-[11px] font-mono text-gray-400"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
            </div>

            <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
              <button
                onClick={() => handleToggleLike(previewTemplate.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                  previewTemplate.liked
                    ? "bg-rose-500/15 border-rose-500/30 text-rose-400"
                    : "bg-white/5 border-white/10 text-gray-300 hover:bg-white/10"
                }`}
              >
                <Heart
                  size={14}
                  className={previewTemplate.liked ? "fill-rose-400" : ""}
                />
                <span>{previewTemplate.likes_count || 0} Likes</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopyModal}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-200 transition-all cursor-pointer"
                >
                  {modalCopied ? (
                    <>
                      <Check size={14} className="text-emerald-400" />
                      <span className="text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={14} />
                      <span>Copy Prompt</span>
                    </>
                  )}
                </button>

                <button
                  onClick={() => handleUseInChat(previewTemplate)}
                  className="flex items-center gap-2 px-5 py-2 rounded-xl bg-linear-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-bold shadow-lg shadow-violet-600/25 transition-all cursor-pointer"
                >
                  <MessageCircle size={14} />
                  <span>Open in AI Chat</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          SHARE NEW PROMPT MODAL
          ======================================================== */}
      {showShareModal && (
        <div
          onClick={() => setShowShareModal(false)}
          className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleShareSubmit}
            className="w-full max-w-lg bg-[#0B101A] border border-[#1e2434] rounded-3xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto no-scrollbar"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-violet-400" />
                <h3 className="text-base font-bold text-white">
                  Publish Community Prompt
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {shareError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs">
                {shareError}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-300">
                Prompt Title *
              </label>
              <input
                type="text"
                required
                value={formState.title}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, title: e.target.value }))
                }
                placeholder="e.g. React Performance Audit"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#050812] border border-[#1e2434] focus:border-violet-500/50 outline-none text-xs text-white placeholder:text-gray-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-gray-300">
                  Category *
                </label>
                <select
                  value={formState.category}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, category: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#050812] border border-[#1e2434] focus:border-violet-500/50 outline-none text-xs text-white"
                >
                  {CATEGORIES.filter((c) => c !== "All").map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-gray-300">
                  Tags (comma separated)
                </label>
                <input
                  type="text"
                  value={formState.tags}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, tags: e.target.value }))
                  }
                  placeholder="react, optimization, frontend"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#050812] border border-[#1e2434] focus:border-violet-500/50 outline-none text-xs text-white placeholder:text-gray-500"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-300">
                Short Description
              </label>
              <input
                type="text"
                value={formState.description}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, description: e.target.value }))
                }
                placeholder="Briefly explain what this prompt achieves"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#050812] border border-[#1e2434] focus:border-violet-500/50 outline-none text-xs text-white placeholder:text-gray-500"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-gray-300">
                  Prompt Content *
                </label>
                <span className="text-[10px] text-gray-500">
                  Use [BRACKETS] for customizable inputs
                </span>
              </div>
              <textarea
                rows={5}
                required
                value={formState.prompt}
                onChange={(e) =>
                  setFormState((p) => ({ ...p, prompt: e.target.value }))
                }
                placeholder="Act as a Senior Staff Engineer. Audit the following [COMPONENT_CODE] for unnecessary re-renders, memory leaks..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#050812] border border-[#1e2434] focus:border-violet-500/50 outline-none text-xs font-mono text-white placeholder:text-gray-500 resize-none"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-gray-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex items-center gap-2 px-5 py-2 rounded-xl bg-linear-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 disabled:opacity-50 text-white text-xs font-bold shadow-lg shadow-violet-600/25 cursor-pointer"
              >
                {isSubmitting && <Loader2 size={13} className="animate-spin" />}
                <span>Publish Prompt</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
