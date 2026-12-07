import sql from "../configs/db.js";

/**
 * GET /api/dashboard/overview
 * Single-round-trip Postgres CTE aggregation for live KPIs, 7-day momentum,
 * career readiness bridge, unified recent activity feed, and trending prompts.
 */
export const getDashboardOverview = async (req, res) => {
  try {
    const { userId } = req.auth();

    const [row] = await sql`
      WITH
      chat_stats AS (
        SELECT
          COUNT(*)::int AS total_threads,
          COUNT(*) FILTER (WHERE updated_at >= NOW() - INTERVAL '7 days')::int AS recent_7d
        FROM chat_threads
        WHERE user_id = ${userId}
      ),
      pdf_stats AS (
        SELECT
          COUNT(*) FILTER (WHERE status = 'ready')::int AS ready_count,
          COUNT(*)::int AS total_count,
          COALESCE(SUM(page_count) FILTER (WHERE status = 'ready'), 0)::int AS total_pages
        FROM pdf_files
        WHERE user_id = ${userId}
      ),
      resume_ranked AS (
        SELECT
          id,
          file_name,
          ats_score,
          analysis->>'grade' AS grade,
          COALESCE(analysis->'aiProfiles'->>'executiveSummary', analysis->>'atsVerdict', '') AS summary,
          COALESCE(analysis->'keywords'->'matched', '[]'::jsonb) AS matched_skills,
          created_at,
          ROW_NUMBER() OVER (ORDER BY created_at DESC) AS rn
        FROM resume_reviews
        WHERE user_id = ${userId}
      ),
      resume_stats AS (
        SELECT
          COUNT(*)::int AS total_scans,
          COALESCE(MAX(ats_score), 0)::int AS best_score,
          MAX(id::text) FILTER (WHERE rn = 1) AS latest_id,
          MAX(file_name) FILTER (WHERE rn = 1) AS latest_file,
          MAX(ats_score) FILTER (WHERE rn = 1)::int AS latest_score,
          MAX(ats_score) FILTER (WHERE rn = 2)::int AS prev_score,
          MAX(grade) FILTER (WHERE rn = 1) AS latest_grade,
          MAX(summary) FILTER (WHERE rn = 1) AS latest_summary,
          (SELECT matched_skills FROM resume_ranked WHERE rn = 1 LIMIT 1) AS latest_skills,
          MAX(created_at) FILTER (WHERE rn = 1) AS latest_at
        FROM resume_ranked
      ),
      interview_stats AS (
        SELECT
          COUNT(*) FILTER (WHERE status = 'completed')::int AS completed_rounds,
          COUNT(*) FILTER (WHERE status = 'active')::int AS in_progress_rounds,
          COALESCE(ROUND(AVG(overall_score) FILTER (WHERE status = 'completed')), 0)::int AS avg_score,
          COALESCE(ROUND(SUM(duration_seconds) / 60.0), 0)::int AS total_minutes,
          MAX(created_at) AS latest_at
        FROM interview_sessions
        WHERE user_id = ${userId}
      ),
      day_series AS (
        SELECT generate_series(
          (CURRENT_DATE - INTERVAL '6 days')::date,
          CURRENT_DATE::date,
          INTERVAL '1 day'
        )::date AS day
      ),
      raw_events AS (
        SELECT updated_at::date AS day FROM chat_threads WHERE user_id = ${userId} AND updated_at >= CURRENT_DATE - INTERVAL '6 days'
        UNION ALL
        SELECT created_at::date AS day FROM pdf_files WHERE user_id = ${userId} AND created_at >= CURRENT_DATE - INTERVAL '6 days'
        UNION ALL
        SELECT created_at::date AS day FROM resume_reviews WHERE user_id = ${userId} AND created_at >= CURRENT_DATE - INTERVAL '6 days'
        UNION ALL
        SELECT created_at::date AS day FROM interview_sessions WHERE user_id = ${userId} AND created_at >= CURRENT_DATE - INTERVAL '6 days'
      ),
      weekly_momentum AS (
        SELECT COALESCE(json_agg(json_build_object(
          'day', TO_CHAR(d.day, 'Dy'),
          'date', d.day,
          'count', COALESCE(e.cnt, 0)
        ) ORDER BY d.day), '[]'::json) AS series
        FROM day_series d
        LEFT JOIN (
          SELECT day, COUNT(*)::int AS cnt FROM raw_events GROUP BY day
        ) e ON d.day = e.day
      ),
      unified_activity AS (
        (
          SELECT id::text, 'chat'::text AS kind, COALESCE(NULLIF(title, ''), 'AI Conversation') AS title,
                 'Chat'::text AS badge, 'ready'::text AS status, updated_at AS ts
          FROM chat_threads
          WHERE user_id = ${userId}
          ORDER BY updated_at DESC
          LIMIT 4
        )
        UNION ALL
        (
          SELECT id::text, 'pdf'::text AS kind, file_name AS title,
                 (COALESCE(page_count, 0)::text || ' pages') AS badge, status, updated_at AS ts
          FROM pdf_files
          WHERE user_id = ${userId}
          ORDER BY updated_at DESC
          LIMIT 4
        )
        UNION ALL
        (
          SELECT id::text, 'resume'::text AS kind, file_name AS title,
                 ('ATS ' || COALESCE(ats_score, 0)::text) AS badge, 'completed'::text AS status, created_at AS ts
          FROM resume_reviews
          WHERE user_id = ${userId}
          ORDER BY created_at DESC
          LIMIT 4
        )
        UNION ALL
        (
          SELECT id::text, 'interview'::text AS kind, (role || ' • ' || difficulty) AS title,
                 CASE WHEN overall_score IS NOT NULL THEN overall_score::text || '/100' ELSE 'In Progress' END AS badge,
                 status, COALESCE(completed_at, created_at) AS ts
          FROM interview_sessions
          WHERE user_id = ${userId}
          ORDER BY created_at DESC
          LIMIT 4
        )
      ),
      recent_feed AS (
        SELECT COALESCE(json_agg(a ORDER BY a.ts DESC), '[]'::json) AS items
        FROM (
          SELECT * FROM unified_activity ORDER BY ts DESC LIMIT 8
        ) a
      ),
      top_prompts AS (
        SELECT COALESCE(json_agg(p), '[]'::json) AS items
        FROM (
          SELECT id, title, category, description, prompt, likes_count, usage_count
          FROM prompt_templates
          ORDER BY (COALESCE(likes_count, 0) * 2 + COALESCE(usage_count, 0)) DESC
          LIMIT 3
        ) p
      )
      SELECT
        (SELECT row_to_json(chat_stats) FROM chat_stats) AS chat_stats,
        (SELECT row_to_json(pdf_stats) FROM pdf_stats) AS pdf_stats,
        (SELECT row_to_json(resume_stats) FROM resume_stats) AS resume_stats,
        (SELECT row_to_json(interview_stats) FROM interview_stats) AS interview_stats,
        (SELECT series FROM weekly_momentum) AS weekly_momentum,
        (SELECT items FROM recent_feed) AS recent_activity,
        (SELECT items FROM top_prompts) AS trending_prompts
    `;

    const chatStats = row?.chat_stats || { total_threads: 0, recent_7d: 0 };
    const pdfStats = row?.pdf_stats || { ready_count: 0, total_count: 0, total_pages: 0 };
    const resumeStats = row?.resume_stats || { total_scans: 0, best_score: 0 };
    const interviewStats = row?.interview_stats || { completed_rounds: 0, in_progress_rounds: 0, avg_score: 0, total_minutes: 0 };

    const atsDelta =
      typeof resumeStats.latest_score === "number" && typeof resumeStats.prev_score === "number"
        ? resumeStats.latest_score - resumeStats.prev_score
        : null;

    // Composite Career Readiness Score (weighted ATS + Interview Score)
    const hasResume = resumeStats.total_scans > 0 && resumeStats.latest_score != null;
    const hasInterview = interviewStats.completed_rounds > 0 && interviewStats.avg_score > 0;
    let readinessScore = 0;
    if (hasResume && hasInterview) {
      readinessScore = Math.round(resumeStats.latest_score * 0.5 + interviewStats.avg_score * 0.5);
    } else if (hasResume) {
      readinessScore = Math.round(resumeStats.latest_score * 0.7);
    } else if (hasInterview) {
      readinessScore = Math.round(interviewStats.avg_score * 0.7);
    }

    const weeklyTotal = (row?.weekly_momentum || []).reduce((acc, d) => acc + (d.count || 0), 0);

    res.json({
      success: true,
      kpis: {
        chats: {
          total: chatStats.total_threads || 0,
          recent7d: chatStats.recent_7d || 0,
        },
        pdfs: {
          total: pdfStats.ready_count || 0,
          allCount: pdfStats.total_count || 0,
          totalPages: pdfStats.total_pages || 0,
        },
        resume: {
          totalScans: resumeStats.total_scans || 0,
          latestScore: resumeStats.latest_score ?? null,
          bestScore: resumeStats.best_score || 0,
          latestGrade: resumeStats.latest_grade || null,
          latestFile: resumeStats.latest_file || null,
          delta: atsDelta,
        },
        interviews: {
          completed: interviewStats.completed_rounds || 0,
          inProgress: interviewStats.in_progress_rounds || 0,
          avgScore: interviewStats.avg_score || 0,
          totalMinutes: interviewStats.total_minutes || 0,
        },
      },
      careerReadiness: {
        score: readinessScore,
        hasResume,
        hasInterview,
        latestResume: hasResume
          ? {
              id: resumeStats.latest_id,
              fileName: resumeStats.latest_file,
              atsScore: resumeStats.latest_score,
              grade: resumeStats.latest_grade || "B+",
              summary: resumeStats.latest_summary || "",
              keySkills: Array.isArray(resumeStats.latest_skills) ? resumeStats.latest_skills.slice(0, 6) : [],
            }
          : null,
      },
      weeklyMomentum: {
        total7d: weeklyTotal,
        days: row?.weekly_momentum || [],
      },
      recentActivity: row?.recent_activity || [],
      trendingPrompts: row?.trending_prompts || [],
    });
  } catch (err) {
    console.error("Dashboard overview error:", err);
    res.status(500).json({
      success: false,
      message: err.message || "Failed to load workspace overview.",
    });
  }
};
