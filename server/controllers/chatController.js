import sql from "../configs/db.js";
import { streamChat, toAIHistory } from "../services/aiService.js";

const MAX_CONTEXT_MESSAGES = 20;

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

// ─── GET /api/chat/threads/:threadId/messages ─── Get messages in a thread
export const getMessages = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { threadId } = req.params;

    const [thread] = await sql`
      SELECT id FROM chat_threads WHERE id = ${threadId} AND user_id = ${userId}
    `;
    if (!thread) return res.status(404).json({ success: false, message: "Thread not found" });

    const messages = await sql`
      SELECT id, role, content, created_at
      FROM chat_messages
      WHERE thread_id = ${threadId}
      ORDER BY created_at ASC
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
  const { message, regenerate = false } = req.body;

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
    if (regenerate) {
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
      await sql`
        INSERT INTO chat_messages (thread_id, role, content)
        VALUES (${threadId}, 'user', ${message})
      `;
    }

    // Fetch last (MAX_CONTEXT_MESSAGES + 1) messages so we get a bounded sliding window
    // excluding the current user message at index 0.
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
      signal: abortController.signal,
      onChunk: (text) => {
        fullResponse += text;
        if (!abortController.signal.aborted && !res.writableEnded) {
          res.write(`data: ${JSON.stringify({ type: "token", content: text })}\n\n`);
        }
      },
    });

    // Save response even if user stopped mid-stream (as long as at least 1 character was generated)
    if (fullResponse.trim().length > 0) {
      await sql`
        INSERT INTO chat_messages (thread_id, role, content)
        VALUES (${threadId}, 'model', ${fullResponse})
      `;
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
      res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
      res.end();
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
