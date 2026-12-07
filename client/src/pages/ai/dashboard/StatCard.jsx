import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";

const ACCENT_MAP = {
  violet: {
    borderHover: "hover:border-violet-500/35",
    iconBox: "bg-violet-500/15 border-violet-500/25 text-violet-400",
    glow: "bg-violet-500/20",
    badgePositive: "bg-violet-500/15 border-violet-500/25 text-violet-300",
  },
  cyan: {
    borderHover: "hover:border-cyan-500/35",
    iconBox: "bg-cyan-500/15 border-cyan-500/25 text-cyan-400",
    glow: "bg-cyan-500/20",
    badgePositive: "bg-cyan-500/15 border-cyan-500/25 text-cyan-300",
  },
  emerald: {
    borderHover: "hover:border-emerald-500/35",
    iconBox: "bg-emerald-500/15 border-emerald-500/25 text-emerald-400",
    glow: "bg-emerald-500/20",
    badgePositive: "bg-emerald-500/15 border-emerald-500/25 text-emerald-300",
  },
  indigo: {
    borderHover: "hover:border-indigo-500/35",
    iconBox: "bg-indigo-500/15 border-indigo-500/25 text-indigo-400",
    glow: "bg-indigo-500/20",
    badgePositive: "bg-indigo-500/15 border-indigo-500/25 text-indigo-300",
  },
};

export default function StatCard({
  title,
  value,
  subtitle,
  badgeText,
  badgeTone = "neutral",
  icon,
  accent = "violet",
  to = "/ai",
  loading = false,
}) {
  const styles = ACCENT_MAP[accent] || ACCENT_MAP.violet;

  const badgeStyle =
    badgeTone === "positive"
      ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
      : badgeTone === "warning"
        ? "bg-amber-500/15 border-amber-500/30 text-amber-300"
        : badgeTone === "accent"
          ? styles.badgePositive
          : "bg-white/[0.04] border-white/10 text-gray-300";

  return (
    <Link
      to={to}
      className={`group relative overflow-hidden rounded-2xl bg-[#0B101A]/90 border border-[#1e2434] ${styles.borderHover} transition-all duration-300 p-4 sm:p-5 flex flex-col justify-between shadow-xl hover:-translate-y-0.5`}
    >
      {/* Subtle Ambient Corner Glow */}
      <div
        className={`absolute -right-8 -top-8 w-24 h-24 rounded-full blur-2xl opacity-15 group-hover:opacity-35 transition-opacity duration-500 pointer-events-none ${styles.glow}`}
      />

      <div className="flex items-start justify-between relative z-10 mb-3">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border transition-transform duration-300 group-hover:scale-105 ${styles.iconBox}`}
        >
          {icon}
        </div>

        <div className="flex items-center gap-1.5">
          {badgeText && (
            <span
              className={`px-2 py-0.5 rounded-md border text-[10px] font-bold font-mono ${badgeStyle}`}
            >
              {badgeText}
            </span>
          )}
          <ArrowUpRight
            size={14}
            className="text-gray-600 group-hover:text-gray-300 transition-colors"
          />
        </div>
      </div>

      <div className="relative z-10 mt-auto">
        {loading ? (
          <div className="space-y-2 animate-pulse">
            <div className="h-7 w-16 rounded-lg bg-white/10" />
            <div className="h-3 w-28 rounded bg-white/5" />
          </div>
        ) : (
          <>
            <p className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-white leading-none mb-1.5 font-mono">
              {value}
            </p>
            <h3 className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
              {title}
            </h3>
            {subtitle && (
              <p className="text-[11px] text-gray-500 mt-1 truncate">
                {subtitle}
              </p>
            )}
          </>
        )}
      </div>
    </Link>
  );
}
