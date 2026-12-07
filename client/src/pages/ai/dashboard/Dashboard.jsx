import { useState, useEffect, useCallback } from "react";
import { useUser } from "@clerk/clerk-react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import StatCard from "./StatCard";
import RecentCreations from "./RecentCreations";
import { useApi } from "../../../hooks/useApi";
import {
  Sparkles,
  FileSearch,
  MessageCircle,
  ArrowRight,
  Zap,
  FileText,
  LayoutTemplate,
  Mic,
  TrendingUp,
  Award,
  Activity,
  ArrowUpRight,
} from "lucide-react";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 300, damping: 24 },
  },
};

export default function Dashboard() {
  const { user } = useUser();
  const api = useApi();
  const navigate = useNavigate();

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/api/dashboard/overview");
      if (res.success) {
        setOverview(res);
      }
    } catch (err) {
      console.error("Failed to fetch dashboard overview:", err);
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    loadOverview();
  }, []);

  const kpis = overview?.kpis;
  const career = overview?.careerReadiness;
  const momentum = overview?.weeklyMomentum;
  const recentActivity = overview?.recentActivity || [];
  const trendingPrompts = overview?.trendingPrompts || [];

  const quickActions = [
    {
      title: "AI Chat",
      desc: "Streaming Gemini assistant",
      icon: MessageCircle,
      path: "/ai/chat",
      color: "from-violet-600 to-indigo-600",
      shadow: "shadow-violet-500/20",
    },
    {
      title: "Chat with PDF",
      desc: "1M context cited Q&A",
      icon: FileText,
      path: "/ai/pdf",
      color: "from-cyan-600 to-blue-600",
      shadow: "shadow-cyan-500/20",
    },
    {
      title: "Review Resume",
      desc: "ATS score & bullet fixes",
      icon: FileSearch,
      path: "/ai/review",
      color: "from-emerald-600 to-teal-600",
      shadow: "shadow-emerald-500/20",
    },
    {
      title: "Mock Interview",
      desc: "Voice & phase recruiter",
      icon: Mic,
      path: "/ai/interview",
      color: "from-indigo-600 to-violet-600",
      shadow: "shadow-indigo-500/20",
    },
    {
      title: "Prompt Hub",
      desc: "Community prompt library",
      icon: LayoutTemplate,
      path: "/ai/community",
      color: "from-fuchsia-600 to-violet-600",
      shadow: "shadow-fuchsia-500/20",
    },
  ];

  const handleLaunchTailoredInterview = () => {
    const r = career?.latestResume;
    if (!r) {
      navigate("/ai/interview");
      return;
    }
    navigate("/ai/interview", {
      state: {
        role: "Software Engineer",
        resumeName: r.fileName,
        atsScore: r.atsScore,
        grade: r.grade || "B+",
        keySkills: r.keySkills || [],
        summary: r.summary || "",
        difficulty:
          r.atsScore >= 80 ? "Senior" : r.atsScore >= 65 ? "Mid-Level" : "Junior",
      },
    });
  };

  const handleUsePrompt = (tpl) => {
    api.post(`/api/templates/${tpl.id}/use`, {}).catch(() => {});
    navigate("/ai/chat", {
      state: { prefillPrompt: tpl.prompt, templateTitle: tpl.title },
    });
  };

  const maxDailyCount = Math.max(
    1,
    ...(momentum?.days || []).map((d) => d.count || 0)
  );

  // Resume delta badge formatting
  const resumeDelta = kpis?.resume?.delta;
  const resumeBadge =
    typeof resumeDelta === "number"
      ? `${resumeDelta >= 0 ? "+" : ""}${resumeDelta} pts`
      : kpis?.resume?.latestGrade
        ? `Grade ${kpis.resume.latestGrade}`
        : null;
  const resumeBadgeTone =
    typeof resumeDelta === "number"
      ? resumeDelta >= 0
        ? "positive"
        : "warning"
      : "accent";

  return (
    <div className="h-full w-full bg-[#050812] text-white flex flex-col relative overflow-hidden">
      {/* Background Glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-violet-600/12 rounded-full blur-[130px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-indigo-600/10 rounded-full blur-[130px] pointer-events-none" />

      <main className="flex-1 p-4 md:p-6 overflow-y-auto relative z-10 no-scrollbar">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="max-w-7xl mx-auto space-y-6 pb-8"
        >
          {/* WELCOME BANNER */}
          <motion.div
            variants={itemVariants}
            className="relative rounded-3xl overflow-hidden border border-[#1e2434] bg-[#0B101A]/85 p-5 md:p-6 shadow-2xl group"
          >
            <div className="absolute -top-24 -right-24 w-64 h-64 bg-violet-500/15 rounded-full blur-3xl pointer-events-none" />

            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/25 text-xs text-violet-300 mb-3">
                  <Zap size={11} className="text-violet-400 fill-violet-400" />
                  <span>Workspace Active</span>
                  {!loading && momentum?.total7d > 0 && (
                    <span className="text-gray-400">
                      • {momentum.total7d} actions this week
                    </span>
                  )}
                </div>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight mb-1.5 text-white">
                  Welcome back, {user?.firstName || "Creator"}
                </h1>
                <p className="text-gray-400 text-sm max-w-xl">
                  Your unified AI workspace for conversations, document intelligence, ATS resume optimization, and live mock interviews.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {career?.score > 0 && (
                  <div className="px-4 py-2.5 rounded-2xl bg-[#050812] border border-[#1e2434] flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                      <Award size={17} />
                    </div>
                    <div>
                      <span className="text-[10px] uppercase tracking-wider font-bold text-gray-500 block">
                        Career Readiness
                      </span>
                      <span className="text-sm font-extrabold font-mono text-white">
                        {career.score}
                        <span className="text-gray-500 text-xs font-normal">
                          /100
                        </span>
                      </span>
                    </div>
                  </div>
                )}

                <Link
                  to="/ai/chat"
                  className="px-5 py-3 rounded-xl bg-linear-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-bold shadow-lg shadow-violet-600/25 flex items-center gap-2 transition-all group/btn"
                >
                  <span>Jump into AI Chat</span>
                  <ArrowRight
                    size={15}
                    className="group-hover/btn:translate-x-0.5 transition-transform"
                  />
                </Link>
              </div>
            </div>
          </motion.div>

          {/* 4 LIVE KPI CARDS */}
          <motion.div
            variants={itemVariants}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            <StatCard
              title="AI Conversations"
              value={kpis?.chats?.total ?? 0}
              subtitle={`${kpis?.chats?.recent7d ?? 0} active in last 7 days`}
              badgeText={
                kpis?.chats?.recent7d > 0 ? `${kpis.chats.recent7d} this wk` : "Chat"
              }
              badgeTone="accent"
              icon={<MessageCircle size={18} />}
              accent="violet"
              to="/ai/chat"
              loading={loading}
            />

            <StatCard
              title="PDFs Analyzed"
              value={kpis?.pdfs?.total ?? 0}
              subtitle={`${kpis?.pdfs?.totalPages ?? 0} total pages indexed`}
              badgeText="1M Context"
              badgeTone="accent"
              icon={<FileText size={18} />}
              accent="cyan"
              to="/ai/pdf"
              loading={loading}
            />

            <StatCard
              title="Latest ATS Score"
              value={
                kpis?.resume?.latestScore != null
                  ? `${kpis.resume.latestScore}/100`
                  : "—"
              }
              subtitle={
                kpis?.resume?.totalScans > 0
                  ? `${kpis.resume.totalScans} scans • Best ${kpis.resume.bestScore}/100`
                  : "Upload resume for ATS audit"
              }
              badgeText={resumeBadge}
              badgeTone={resumeBadgeTone}
              icon={<FileSearch size={18} />}
              accent="emerald"
              to="/ai/review"
              loading={loading}
            />

            <StatCard
              title="Mock Interviews"
              value={kpis?.interviews?.completed ?? 0}
              subtitle={
                kpis?.interviews?.completed > 0
                  ? `Avg ${kpis.interviews.avgScore}/100 • ${kpis.interviews.totalMinutes}m practiced`
                  : "Practice AI recruiter rounds"
              }
              badgeText={
                kpis?.interviews?.inProgress > 0
                  ? `${kpis.interviews.inProgress} active`
                  : kpis?.interviews?.avgScore > 0
                    ? `Avg ${kpis.interviews.avgScore}`
                    : "Voice Ready"
              }
              badgeTone={
                kpis?.interviews?.inProgress > 0 ? "warning" : "accent"
              }
              icon={<Mic size={18} />}
              accent="indigo"
              to="/ai/interview"
              loading={loading}
            />
          </motion.div>

          {/* QUICK TOOLS STRIP */}
          <motion.div variants={itemVariants} className="space-y-3">
            <h2 className="text-xs font-bold tracking-widest text-gray-400 uppercase">
              Quick Launch Tools
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
              {quickActions.map((action) => (
                <Link
                  key={action.path}
                  to={action.path}
                  className="group relative rounded-2xl overflow-hidden border border-[#1e2434] bg-[#0B101A]/90 p-4 hover:border-violet-500/35 transition-all duration-300 shadow-lg hover:-translate-y-0.5"
                >
                  <div className="flex flex-col gap-3 relative z-10">
                    <div
                      className={`w-9 h-9 rounded-xl bg-linear-to-br ${action.color} p-[1px] shadow-md ${action.shadow}`}
                    >
                      <div className="w-full h-full rounded-[11px] bg-[#0B101A] flex items-center justify-center group-hover:bg-transparent transition-colors duration-300">
                        <action.icon className="w-4 h-4 text-white" />
                      </div>
                    </div>
                    <div>
                      <h3 className="font-semibold text-sm text-gray-200 group-hover:text-white transition-colors">
                        {action.title}
                      </h3>
                      <p className="text-[11px] text-gray-500 mt-0.5 line-clamp-1">
                        {action.desc}
                      </p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </motion.div>

          {/* TWO COLUMN WORKSPACE HUB */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* LEFT (2 Cols): Unified Recent Workspace Activity */}
            <motion.div variants={itemVariants} className="lg:col-span-2">
              <RecentCreations items={recentActivity} loading={loading} />
            </motion.div>

            {/* RIGHT (1 Col): Career Pipeline + Weekly Momentum + Trending Prompts */}
            <motion.div variants={itemVariants} className="space-y-5">
              {/* Career Readiness / Resume -> Interview Bridge */}
              <div className="rounded-2xl border border-[#1e2434] bg-[#0B101A]/90 p-5 shadow-xl space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
                    <Sparkles size={13} className="text-violet-400" />
                    Career Readiness Bridge
                  </span>
                  {career?.latestResume?.grade && (
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold font-mono">
                      ATS {career.latestResume.atsScore}/100
                    </span>
                  )}
                </div>

                {career?.latestResume ? (
                  <>
                    <div className="space-y-1.5">
                      <p className="text-xs text-gray-300 font-medium truncate">
                        Latest Resume:{" "}
                        <span className="text-white font-semibold">
                          {career.latestResume.fileName}
                        </span>
                      </p>
                      <div className="w-full h-1.5 rounded-full bg-white/5 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-linear-to-r from-violet-500 to-emerald-400 transition-all duration-700"
                          style={{
                            width: `${Math.min(100, Math.max(8, career.score || career.latestResume.atsScore))}%`,
                          }}
                        />
                      </div>
                    </div>

                    {career.latestResume.keySkills?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {career.latestResume.keySkills.slice(0, 4).map((skill) => (
                          <span
                            key={skill}
                            className="px-2 py-0.5 rounded-md bg-[#050812] border border-white/10 text-[10px] text-gray-300 font-mono"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    )}

                    <button
                      onClick={handleLaunchTailoredInterview}
                      className="w-full py-2.5 px-4 rounded-xl bg-linear-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-bold shadow-md shadow-violet-600/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <Mic size={14} />
                      <span>Practice Interview for This Resume</span>
                    </button>
                  </>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs text-gray-400 leading-relaxed">
                      Upload your resume in <strong className="text-gray-200">Review Resume</strong> to unlock your ATS score and launch resume-tailored mock interviews.
                    </p>
                    <Link
                      to="/ai/review"
                      className="w-full py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-all"
                    >
                      <FileSearch size={14} className="text-emerald-400" />
                      <span>Scan Your Resume</span>
                    </Link>
                  </div>
                )}
              </div>

              {/* 7-Day Activity Momentum */}
              <div className="rounded-2xl border border-[#1e2434] bg-[#0B101A]/90 p-5 shadow-xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                    <Activity size={13} className="text-violet-400" />
                    7-Day Momentum
                  </span>
                  <span className="text-[11px] font-mono text-violet-300 font-semibold">
                    {momentum?.total7d ?? 0} total
                  </span>
                </div>

                <div className="grid grid-cols-7 gap-2 items-end h-16 pt-2">
                  {(momentum?.days || []).map((d) => {
                    const pct = Math.max(
                      12,
                      Math.round(((d.count || 0) / maxDailyCount) * 100)
                    );
                    const hasActivity = (d.count || 0) > 0;
                    return (
                      <div
                        key={d.date}
                        className="flex flex-col items-center gap-1.5 h-full justify-end"
                        title={`${d.day}: ${d.count} actions`}
                      >
                        <div className="w-full flex-1 flex items-end justify-center">
                          <div
                            className={`w-full max-w-[18px] rounded-t-md transition-all duration-500 ${
                              hasActivity
                                ? "bg-linear-to-t from-violet-600 to-indigo-400 shadow-[0_0_10px_rgba(139,92,246,0.35)]"
                                : "bg-white/[0.06]"
                            }`}
                            style={{ height: `${hasActivity ? pct : 12}%` }}
                          />
                        </div>
                        <span className="text-[9px] font-mono text-gray-500">
                          {d.day?.slice(0, 2)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Trending Community Prompts */}
              {trendingPrompts.length > 0 && (
                <div className="rounded-2xl border border-[#1e2434] bg-[#0B101A]/90 p-5 shadow-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                      <TrendingUp size={13} className="text-violet-400" />
                      Trending Prompts
                    </span>
                    <Link
                      to="/ai/community"
                      className="text-[11px] text-violet-400 hover:text-violet-300 font-semibold"
                    >
                      View all →
                    </Link>
                  </div>

                  <div className="space-y-2">
                    {trendingPrompts.map((tpl) => (
                      <button
                        key={tpl.id}
                        onClick={() => handleUsePrompt(tpl)}
                        className="w-full p-2.5 rounded-xl bg-[#050812] hover:bg-white/[0.04] border border-white/5 hover:border-violet-500/35 flex items-center justify-between gap-2 text-left transition-all group cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-gray-200 group-hover:text-white truncate">
                            {tpl.title}
                          </p>
                          <p className="text-[10px] text-gray-500 font-mono">
                            {tpl.category} • {tpl.usage_count || 0} uses
                          </p>
                        </div>
                        <ArrowUpRight
                          size={13}
                          className="text-gray-600 group-hover:text-violet-400 shrink-0"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
