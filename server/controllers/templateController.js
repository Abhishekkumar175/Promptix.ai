import sql from "../configs/db.js";

// ─── GET /api/templates ─── List templates with category, search, sort & user's like state
export const getTemplates = async (req, res) => {
  try {
    const { category, q, sort = "trending" } = req.query;
    const userId = req.auth?.()?.userId || null;

    const searchPattern = q && q.trim() ? `%${q.trim()}%` : null;
    const searchExact = q && q.trim() ? q.trim().toLowerCase() : null;
    const activeCategory = category && category !== "All" ? category : null;

    const rows = await sql`
      SELECT
        t.*,
        CASE WHEN l.user_id IS NOT NULL THEN true ELSE false END AS liked
      FROM prompt_templates t
      LEFT JOIN prompt_template_likes l
        ON l.template_id = t.id AND l.user_id = ${userId || ""}
      WHERE (${activeCategory}::text IS NULL OR t.category = ${activeCategory})
        AND (
          ${searchPattern}::text IS NULL
          OR t.title ILIKE ${searchPattern}
          OR t.description ILIKE ${searchPattern}
          OR t.prompt ILIKE ${searchPattern}
          OR ${searchExact} = ANY(t.tags)
        )
    `;

    // Sort safely in JS to support multiple sort modes cleanly without dynamic SQL interpolation
    const sorted = [...rows].sort((a, b) => {
      if (sort === "recent") {
        return new Date(b.created_at) - new Date(a.created_at);
      }
      if (sort === "top") {
        return (b.likes_count || 0) - (a.likes_count || 0);
      }
      // Default: trending = weighted score of likes + usage
      const scoreA = (a.likes_count || 0) * 2 + (a.usage_count || 0);
      const scoreB = (b.likes_count || 0) * 2 + (b.usage_count || 0);
      return scoreB - scoreA;
    });

    const templates = sorted.map((t) => ({
      ...t,
      isOwner: Boolean(userId && t.author_id === userId),
    }));

    res.json({ success: true, templates });
  } catch (err) {
    console.error("Get templates error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET /api/templates/categories ─── Get all unique categories
export const getCategories = async (req, res) => {
  try {
    const rows = await sql`
      SELECT DISTINCT category, COUNT(*)::int as count
      FROM prompt_templates
      GROUP BY category
      ORDER BY count DESC
    `;
    res.json({ success: true, categories: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET /api/templates/:id ─── Get single template
export const getTemplate = async (req, res) => {
  try {
    const [template] = await sql`
      SELECT * FROM prompt_templates WHERE id = ${req.params.id}
    `;
    if (!template) return res.status(404).json({ success: false, message: "Template not found" });
    res.json({ success: true, template });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── POST /api/templates ─── Publish a new community prompt
export const createTemplate = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { title, description, prompt, category, tags = [] } = req.body;

    if (!title?.trim() || !prompt?.trim() || !category?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Title, category, and prompt content are required.",
      });
    }

    const cleanTags = Array.isArray(tags)
      ? tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean).slice(0, 6)
      : String(tags)
          .split(",")
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
          .slice(0, 6);

    const authorName = req.userDisplayName || "Promptix Creator";

    const [created] = await sql`
      INSERT INTO prompt_templates (
        title, description, prompt, category, tags, author_id, author_name, likes_count, usage_count
      ) VALUES (
        ${title.trim()},
        ${description?.trim() || ""},
        ${prompt.trim()},
        ${category.trim()},
        ${cleanTags},
        ${userId},
        ${authorName},
        1,
        0
      )
      RETURNING *
    `;

    // Auto-like own published prompt so creator sees initial upvote
    await sql`
      INSERT INTO prompt_template_likes (template_id, user_id)
      VALUES (${created.id}, ${userId})
      ON CONFLICT DO NOTHING
    `;

    res.status(201).json({
      success: true,
      template: { ...created, liked: true, isOwner: true },
    });
  } catch (err) {
    console.error("Create template error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── POST /api/templates/:id/like ─── Toggle like on a community prompt
export const toggleLikeTemplate = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { id } = req.params;

    const existing = await sql`
      SELECT 1 FROM prompt_template_likes
      WHERE template_id = ${id} AND user_id = ${userId}
    `;

    let liked = false;
    let updated;

    if (existing.length > 0) {
      await sql`
        DELETE FROM prompt_template_likes
        WHERE template_id = ${id} AND user_id = ${userId}
      `;
      [updated] = await sql`
        UPDATE prompt_templates
        SET likes_count = GREATEST(0, COALESCE(likes_count, 0) - 1)
        WHERE id = ${id}
        RETURNING likes_count
      `;
      liked = false;
    } else {
      await sql`
        INSERT INTO prompt_template_likes (template_id, user_id)
        VALUES (${id}, ${userId})
        ON CONFLICT DO NOTHING
      `;
      [updated] = await sql`
        UPDATE prompt_templates
        SET likes_count = COALESCE(likes_count, 0) + 1
        WHERE id = ${id}
        RETURNING likes_count
      `;
      liked = true;
    }

    if (!updated) {
      return res.status(404).json({ success: false, message: "Prompt not found" });
    }

    res.json({
      success: true,
      liked,
      likes_count: updated.likes_count,
    });
  } catch (err) {
    console.error("Toggle like error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── POST /api/templates/:id/use ─── Track usage (increment counter)
export const useTemplate = async (req, res) => {
  try {
    const [updated] = await sql`
      UPDATE prompt_templates
      SET usage_count = COALESCE(usage_count, 0) + 1
      WHERE id = ${req.params.id}
      RETURNING usage_count
    `;
    res.json({ success: true, usage_count: updated?.usage_count });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── DELETE /api/templates/:id ─── Delete user's own published prompt
export const deleteTemplate = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { id } = req.params;

    const deleted = await sql`
      DELETE FROM prompt_templates
      WHERE id = ${id} AND author_id = ${userId}
      RETURNING id
    `;

    if (deleted.length === 0) {
      return res.status(403).json({
        success: false,
        message: "Prompt not found or you do not have permission to delete it.",
      });
    }

    res.json({ success: true, id });
  } catch (err) {
    console.error("Delete template error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};
