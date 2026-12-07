import {
  Compass,
  Sparkles,
  MessageCircle,
  FileText,
  FileSearch,
  Mic,
  ArrowUpRight,
  Clock,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

const KIND_META = {
  chat: {
    label: "AI Chat",
    icon: MessageCircle,
    badgeColor: "bg-violet-500/15 border-violet-500/30 text-violet-300",
    iconBg: "bg-violet-500/15 border-violet-500/25 text-violet-400",
  },
  pdf: {
    label: "PDF Q&A",
    icon: FileText,
    badgeColor: "bg-cyan-500/15 border-cyan-500/30 text-cyan-300",
    iconBg: "bg-cyan-500/15 border-cyan-500/25 text-cyan-400",
  },
  resume: {
    label: "Resume ATS",
    icon: FileSearch,
    badgeColor: "bg-emerald-500/15 border-emerald-500/30 text-emerald-300",
    iconBg: "bg-emerald-500/15 border-emerald-500/25 text-emerald-400",
  },
  interview: {
    label: "Mock Interview",
    icon: Mic,
    badgeColor: "bg-indigo-500/15 border-indigo-500/30 text-indigo-300",
    iconBg: "bg-indigo-500/15 border-indigo-500/25 text-indigo-400",
  },
};

function formatRelativeTime(ts) {
  if (!ts) return "";
  const diffMs = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export default function RecentCreations({ items = [], loading = false }) {
  const navigate = useNavigate();

  const handleOpenItem = (item) => {
    if (item.kind === "chat") {
      navigate("/ai/chat", { state: { threadId: item.id } });
    } else if (item.kind === "pdf") {
      navigate("/ai/pdf", { state: { fileId: item.id } });
    } else if (item.kind === "resume") {
      navigate("/ai/review", { state: { reviewId: item.id } });
    } else if (item.kind === "interview") {
      navigate("/ai/interview", { state: { sessionId: item.id } });
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold tracking-widest text-gray-400 uppercase flex items-center gap-2">
          <Clock size={13} className="text-violet-400" />
          Recent Workspace Activity
        </h3>
        {items.length > 0 && (
          <span className="text-[11px] font-mono text-gray-500">
            Latest {items.length} actions across tools
          </span>
        )}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[#1e2434] bg-[#0B101A]/80 p-4 space-y-2.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-14 rounded-xl bg-white/[0.03] animate-pulse"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="relative border border-dashed border-[#1e2434] rounded-3xl bg-[#0B101A]/60 p-10 flex flex-col items-center justify-center text-center overflow-hidden">
          <div className="absolute inset-0 bg-linear-to-b from-transparent to-violet-900/10 pointer-events-none" />

          <div className="relative mb-5">
            <div className="w-16 h-16 bg-[#050812] border border-white/10 rounded-full flex items-center justify-center shadow-lg relative z-10">
              <Compass className="w-8 h-8 text-gray-500" />
              <div className="absolute -top-1 -right-1 w-5 h-5 bg-violet-600 rounded-full flex items-center justify-center shadow-md animate-bounce">
                <Sparkles className="w-2.5 h-2.5 text-white" />
              </div>
            </div>
          </div>

          <h4 className="text-lg font-semibold text-white mb-1.5">
            Your Workspace is Ready
          </h4>
          <p className="text-xs text-gray-400 max-w-md mx-auto mb-6 leading-relaxed">
            Start an AI conversation, analyze a PDF document, audit your resume, or practice a mock interview — all your activity appears here automatically.
          </p>

          <Link
            to="/ai/chat"
            className="px-5 py-2.5 rounded-xl bg-linear-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-bold shadow-lg shadow-violet-600/25 transition-all"
          >
            Start Exploring
          </Link>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#1e2434] bg-[#0B101A]/90 divide-y divide-white/[0.04] overflow-hidden shadow-xl">
          {items.map((item) => {
            const meta = KIND_META[item.kind] || KIND_META.chat;
            const IconComponent = meta.icon;

            return (
              <button
                key={`${item.kind}-${item.id}`}
                onClick={() => handleOpenItem(item)}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.03] transition-colors text-left group cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${meta.iconBg}`}
                  >
                    <IconComponent size={15} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-[13px] font-semibold text-gray-200 group-hover:text-white truncate">
                      {item.title}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5 text-[10px] text-gray-500 font-mono">
                      <span>{meta.label}</span>
                      <span>•</span>
                      <span>{formatRelativeTime(item.ts)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {item.badge && (
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-bold font-mono ${meta.badgeColor}`}
                    >
                      {item.badge}
                    </span>
                  )}
                  <ArrowUpRight
                    size={14}
                    className="text-gray-600 group-hover:text-violet-400 transition-colors"
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
