import { useState } from "react";
import {
  Heart,
  Copy,
  Check,
  MessageCircle,
  Maximize2,
  Trash2,
  Zap,
  Sparkles,
  User,
} from "lucide-react";
import { motion } from "framer-motion";

const CATEGORY_STYLES = {
  Coding: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  Career: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  Writing: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  Marketing: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  Academic: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  Business: "bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30",
};

export function renderPromptWithPlaceholders(text = "") {
  const parts = text.split(/(\[[^\]]+\])/g);
  return parts.map((part, i) =>
    part.startsWith("[") && part.endsWith("]") ? (
      <span
        key={i}
        className="px-1 py-0.5 rounded bg-violet-500/20 text-violet-300 border border-violet-500/30 font-semibold"
      >
        {part}
      </span>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

export default function PromptCard({
  template,
  onLike,
  onUseInChat,
  onPreview,
  onDelete,
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(template.prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (err) {
      console.error("Failed to copy prompt:", err);
    }
  };

  const categoryStyle =
    CATEGORY_STYLES[template.category] ||
    "bg-white/10 text-gray-300 border-white/15";

  const isCurated = !template.author_id;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      onClick={() => onPreview(template)}
      className="group relative flex flex-col justify-between bg-[#0B101A]/90 hover:bg-[#0E1422] border border-[#1e2434] hover:border-violet-500/40 rounded-2xl p-5 shadow-xl transition-all duration-300 cursor-pointer overflow-hidden"
    >
      {/* Top hover highlight line */}
      <div className="absolute inset-x-0 top-0 h-[1px] bg-linear-to-r from-transparent via-violet-500/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

      <div>
        {/* Top Row: Category + Author + Quick Actions */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border shrink-0 ${categoryStyle}`}
            >
              {template.category}
            </span>

            <span className="inline-flex items-center gap-1 text-[11px] text-gray-400 truncate">
              {isCurated ? (
                <Sparkles size={11} className="text-violet-400 shrink-0" />
              ) : (
                <User size={11} className="text-gray-500 shrink-0" />
              )}
              <span className="truncate">
                {template.author_name || "Promptix Curated"}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {template.isOwner && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(template.id);
                }}
                className="p-1.5 rounded-lg text-gray-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                title="Delete your prompt"
              >
                <Trash2 size={13} />
              </button>
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onPreview(template);
              }}
              className="p-1.5 rounded-lg text-gray-500 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title="View full prompt"
            >
              <Maximize2 size={13} />
            </button>
          </div>
        </div>

        {/* Title & Description */}
        <h3 className="text-base font-bold text-white group-hover:text-violet-200 transition-colors mb-1 line-clamp-1">
          {template.title}
        </h3>
        {template.description && (
          <p className="text-xs text-gray-400 line-clamp-2 mb-3.5 leading-relaxed">
            {template.description}
          </p>
        )}

        {/* Prompt Snippet Box */}
        <div className="rounded-xl bg-[#050812] border border-white/5 p-3 mb-3.5">
          <p className="text-[12px] font-mono text-gray-300 leading-relaxed line-clamp-3">
            {renderPromptWithPlaceholders(template.prompt)}
          </p>
        </div>

        {/* Tags */}
        {Array.isArray(template.tags) && template.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {template.tags.slice(0, 4).map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/5 text-[10px] font-mono text-gray-400"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Footer: Like + Usage + Copy + Use in Chat */}
      <div className="pt-3 border-t border-white/5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onLike(template.id);
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
              template.liked
                ? "bg-rose-500/15 border-rose-500/30 text-rose-400"
                : "bg-white/[0.03] border-white/10 text-gray-400 hover:text-white hover:bg-white/10"
            }`}
            title="Upvote prompt"
          >
            <Heart
              size={13}
              className={template.liked ? "fill-rose-400" : ""}
            />
            <span>{template.likes_count || 0}</span>
          </button>

          <span
            className="flex items-center gap-1 text-[11px] text-gray-500 font-mono"
            title="Times used in AI Chat"
          >
            <Zap size={11} className="text-violet-400" />
            {template.usage_count || 0}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/10 border border-white/10 text-xs font-medium text-gray-300 hover:text-white transition-all cursor-pointer"
            title="Copy prompt text"
          >
            {copied ? (
              <>
                <Check size={13} className="text-emerald-400" />
                <span className="text-emerald-400 text-[11px]">Copied</span>
              </>
            ) : (
              <>
                <Copy size={13} />
                <span className="text-[11px]">Copy</span>
              </>
            )}
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              onUseInChat(template);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-linear-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-semibold shadow-md shadow-violet-600/20 transition-all cursor-pointer"
            title="Pre-fill this prompt in AI Chat"
          >
            <MessageCircle size={13} />
            <span>Use in Chat</span>
          </button>
        </div>
      </div>
    </motion.div>
  );
}
