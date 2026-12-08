import sql from "../configs/db.js";
import {
  streamChat,
  toAIHistory,
  generateFollowUpSuggestions,
} from "../services/aiService.js";

const MAX_CONTEXT_MESSAGES = 20;

// ─── GET /api/chat/init ─── Single round-trip init: threads + active thread messages
export const getChatInit = async (req, res) => {
  try {
    const { userId } = req.auth();
    const rawId = req.query.threadId || "";
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const requestedId = uuidRegex.test(rawId) ? rawId : null;

    const [row] = await sql`
      WITH user_threads AS (
        SELECT id, title, model, created_at, updated_at
        FROM chat_threads
        WHERE user_id = ${userId}
        ORDER BY updated_at DESC
        LIMIT 50
      ),
      target_thread AS (
        SELECT id
        FROM user_threads
        WHERE (${requestedId}::uuid IS NULL OR id = ${requestedId}::uuid)
        ORDER BY updated_at DESC
        LIMIT 1
      ),
      target_messages AS (
        SELECT m.id, m.role, m.content, m.created_at
        FROM chat_messages m
        INNER JOIN target_thread t ON m.thread_id = t.id
        ORDER BY m.created_at ASC
      )
      SELECT
        COALESCE((SELECT json_agg(ut ORDER BY ut.updated_at DESC) FROM user_threads ut), '[]'::json) AS threads,
        (SELECT id FROM target_thread LIMIT 1) AS active_thread_id,
        COALESCE((SELECT json_agg(tm ORDER BY tm.created_at ASC) FROM target_messages tm), '[]'::json) AS messages
    `;

    res.json({
      success: true,
      threads: row?.threads || [],
      activeThreadId: row?.active_thread_id || null,
      messages: row?.messages || [],
    });
  } catch (err) {
    console.error("Chat init error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET /api/chat/threads ─── List user's chat threads
export const getThreads = async (req, res) => {
  try {
    const { userId } = req.auth();
    const threads = await sql`
      SELECT id, title, model, created_at, updated_at
      FROM chat_threads
      WHERE user_id = ${userId}
      ORDER BY updated_at DESC
      LIMIT 50
    `;
    res.json({ success: true, threads });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── POST /api/chat/threads ─── Create new thread
export const createThread = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { title = "New Chat" } = req.body;

    const [thread] = await sql`
      INSERT INTO chat_threads (user_id, title)
      VALUES (${userId}, ${title})
      RETURNING *
    `;
    res.json({ success: true, thread });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── PATCH /api/chat/threads/:threadId ─── Rename a thread
export const renameThread = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { threadId } = req.params;
    const { title } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: "Title is required." });
    }

    const [updated] = await sql`
      UPDATE chat_threads
      SET title = ${title.trim().slice(0, 120)}, updated_at = NOW()
      WHERE id = ${threadId} AND user_id = ${userId}
      RETURNING id, title, model, created_at, updated_at
    `;

    if (!updated) {
      return res.status(404).json({ success: false, message: "Thread not found." });
    }

    res.json({ success: true, thread: updated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── GET /api/chat/threads/:threadId/messages ─── Get messages in a thread (single JOIN query)
export const getMessages = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { threadId } = req.params;

    const messages = await sql`
      SELECT m.id, m.role, m.content, m.created_at
      FROM chat_messages m
      INNER JOIN chat_threads t ON t.id = m.thread_id
      WHERE m.thread_id = ${threadId} AND t.user_id = ${userId}
      ORDER BY m.created_at ASC
    `;

    res.json({ success: true, messages });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── DELETE /api/chat/threads/:threadId ─── Delete a thread
export const deleteThread = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { threadId } = req.params;

    await sql`
      DELETE FROM chat_threads WHERE id = ${threadId} AND user_id = ${userId}
    `;
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── POST /api/chat/threads/:threadId/stream ─── Stream a chat response (SSE)
export const streamMessage = async (req, res) => {
  const { userId } = req.auth();
  const { threadId } = req.params;
  const {
    message,
    regenerate = false,
    persona = "general",
    editMessageId = null,
  } = req.body;

  if (!message?.trim()) {
    return res.status(400).json({ success: false, message: "Message is required" });
  }

  // Verify thread ownership before setting SSE headers
  const [thread] = await sql`
    SELECT id FROM chat_threads WHERE id = ${threadId} AND user_id = ${userId}
  `;
  if (!thread) return res.status(404).json({ success: false, message: "Thread not found" });

  // Set SSE headers
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.flushHeaders();

  // Abort upstream LLM stream immediately if client clicks Stop or disconnects
  const abortController = new AbortController();
  res.on("close", () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  });

  try {
    let userMessageId = null;

    if (editMessageId) {
      // Edit & Resend: truncate target message and all subsequent messages in this thread
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (uuidRegex.test(editMessageId)) {
        const [target] = await sql`
          SELECT created_at FROM chat_messages
          WHERE id = ${editMessageId} AND thread_id = ${threadId}
        `;
        if (target) {
          await sql`
            DELETE FROM chat_messages
            WHERE thread_id = ${threadId} AND created_at >= ${target.created_at}
          `;
        }
      }
      const [insertedUser] = await sql`
        INSERT INTO chat_messages (thread_id, role, content)
        VALUES (${threadId}, 'user', ${message})
        RETURNING id
      `;
      userMessageId = insertedUser?.id || null;
    } else if (regenerate) {
      await sql`
        DELETE FROM chat_messages
        WHERE id = (
          SELECT id FROM chat_messages
          WHERE thread_id = ${threadId} AND role = 'model'
          ORDER BY created_at DESC
          LIMIT 1
        )
      `;
    } else {
      const [insertedUser] = await sql`
        INSERT INTO chat_messages (thread_id, role, content)
        VALUES (${threadId}, 'user', ${message})
        RETURNING id
      `;
      userMessageId = insertedUser?.id || null;
    }

    // Fetch last (MAX_CONTEXT_MESSAGES + 1) messages so we get a bounded sliding window
    const recentRows = await sql`
      SELECT role, content FROM chat_messages
      WHERE thread_id = ${threadId}
      ORDER BY created_at DESC
      LIMIT ${MAX_CONTEXT_MESSAGES + 1}
    `;
    const prevMessages = recentRows.slice(1).reverse();
    const aiHistory = toAIHistory(prevMessages);

    let fullResponse = "";

    await streamChat({
      history: aiHistory,
      userMessage: message,
      persona,
      signal: abortController.signal,
      onChunk: (text) => {
        fullResponse += text;
        if (!abortController.signal.aborted && !res.writableEnded) {
          res.write(`data: ${JSON.stringify({ type: "token", content: text })}\n\n`);
        }
      },
    });

    let assistantMessageId = null;
    if (fullResponse.trim().length > 0) {
      const [insertedAi] = await sql`
        INSERT INTO chat_messages (thread_id, role, content)
        VALUES (${threadId}, 'model', ${fullResponse})
        RETURNING id
      `;
      assistantMessageId = insertedAi?.id || null;
    }

    // Update thread timestamp and auto-title on first exchange
    if (prevMessages.length === 0) {
      const shortTitle = message.slice(0, 60) + (message.length > 60 ? "..." : "");
      await sql`
        UPDATE chat_threads SET title = ${shortTitle}, updated_at = NOW() WHERE id = ${threadId}
      `;
    } else {
      await sql`UPDATE chat_threads SET updated_at = NOW() WHERE id = ${threadId}`;
    }

    if (!abortController.signal.aborted && !res.writableEnded) {
      res.write(
        `data: ${JSON.stringify({
          type: "done",
          userMessageId,
          assistantMessageId,
        })}\n\n`
      );

      // Generate smart follow-up chips asynchronously after signaling done so response finishes with 0 added latency
      const followUps = await generateFollowUpSuggestions(
        message,
        fullResponse,
        abortController.signal
      );
      if (followUps.length > 0 && !abortController.signal.aborted && !res.writableEnded) {
        res.write(`data: ${JSON.stringify({ type: "followups", suggestions: followUps })}\n\n`);
      }

      if (!res.writableEnded) {
        res.end();
      }
    }
  } catch (err) {
    if (abortController.signal.aborted) {
      return;
    }
    console.error("Stream error:", err);
    const isRateLimit =
      err.message?.includes("Too Many Requests") ||
      err.message?.includes("RESOURCE_EXHAUSTED") ||
      err.status === 429;
    const errorMsg = isRateLimit
      ? "⚠️ The AI is temporarily busy (rate limit). Please wait a moment and try again."
      : `⚠️ Something went wrong: ${err.message?.slice(0, 100) || "Unknown error"}`;

    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify({ type: "error", message: errorMsg })}\n\n`);
      res.end();
    }
  }
};
