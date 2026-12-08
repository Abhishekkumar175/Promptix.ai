import { createContext, useContext, useState, useCallback, useRef } from "react";
import { useApi } from "../hooks/useApi";

const ChatContext = createContext(null);

export function ChatProvider({ children }) {
  const api = useApi();

  const [threads, setThreads] = useState([]);
  const [activeThreadId, setActiveThreadId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [persona, setPersona] = useState("general");
  const [followUps, setFollowUps] = useState([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isLoadingThreads, setIsLoadingThreads] = useState(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);

  const abortControllerRef = useRef(null);
  const messagesCacheRef = useRef(new Map());
  const initializedRef = useRef(false);

  // ── Stop active generation ──
  const stopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
    setMessages((prev) => {
      const next = prev.map((m) => (m.streaming ? { ...m, streaming: false } : m));
      if (activeThreadId) messagesCacheRef.current.set(activeThreadId, next);
      return next;
    });
  }, [activeThreadId]);

  // ── Refresh thread list only (e.g. after auto-titling a new thread) ──
  const loadThreads = useCallback(async () => {
    try {
      const { threads: data } = await api.get("/api/chat/threads");
      setThreads(data || []);
    } catch (err) {
      console.error("Failed to refresh threads:", err);
    }
  }, [api]);

  // ── Select a thread and load its messages (with instant client cache) ──
  const selectThread = useCallback(
    async (threadId) => {
      if (!threadId || threadId === activeThreadId) return;
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
      setIsStreaming(false);
      setFollowUps([]);
      setActiveThreadId(threadId);

      // Instant hit from in-memory cache (0ms)
      if (messagesCacheRef.current.has(threadId)) {
        setMessages(messagesCacheRef.current.get(threadId));
        setIsLoadingMessages(false);
        return;
      }

      setMessages([]);
      try {
        setIsLoadingMessages(true);
        const { messages: data } = await api.get(`/api/chat/threads/${threadId}/messages`);
        const normalized = (data || []).map((m) => ({
          ...m,
          role: m.role === "model" ? "assistant" : m.role,
        }));
        messagesCacheRef.current.set(threadId, normalized);
        setMessages(normalized);
      } catch (err) {
        console.error("Failed to load messages:", err);
      } finally {
        setIsLoadingMessages(false);
      }
    },
    [activeThreadId, api]
  );

  // ── Single-call initialization (threads + initial/requested thread messages) ──
  const ensureChatLoaded = useCallback(
    async (preferredThreadId = null) => {
      if (initializedRef.current) {
        if (preferredThreadId && preferredThreadId !== activeThreadId) {
          selectThread(preferredThreadId);
        }
        return;
      }
      initializedRef.current = true;

      try {
        setIsLoadingThreads(true);
        setIsLoadingMessages(true);
        const query = preferredThreadId ? `?threadId=${encodeURIComponent(preferredThreadId)}` : "";
        const res = await api.get(`/api/chat/init${query}`);
        if (res.success) {
          setThreads(res.threads || []);
          if (res.activeThreadId) {
            const normalized = (res.messages || []).map((m) => ({
              ...m,
              role: m.role === "model" ? "assistant" : m.role,
            }));
            setActiveThreadId(res.activeThreadId);
            setMessages(normalized);
            messagesCacheRef.current.set(res.activeThreadId, normalized);
          }
        }
      } catch (err) {
        console.error("Failed to initialize chat:", err);
        initializedRef.current = false;
      } finally {
        setIsLoadingThreads(false);
        setIsLoadingMessages(false);
      }
    },
    [api, activeThreadId, selectThread]
  );

  // ── Create new chat ──
  const createNewChat = useCallback(async () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
    setFollowUps([]);

    try {
      const { thread } = await api.post("/api/chat/threads", { title: "New Chat" });
      setThreads((prev) => [thread, ...prev]);
      setActiveThreadId(thread.id);
      setMessages([]);
      messagesCacheRef.current.set(thread.id, []);
      return thread;
    } catch (err) {
      console.error("Failed to create thread:", err);
    }
  }, [api]);

  // ── Rename a thread ──
  const renameThread = useCallback(
    async (id, newTitle) => {
      const trimmed = newTitle?.trim();
      if (!trimmed) return;
      setThreads((prev) =>
        prev.map((t) => (t.id === id ? { ...t, title: trimmed } : t))
      );
      try {
        await api.patch(`/api/chat/threads/${id}`, { title: trimmed });
      } catch (err) {
        console.error("Failed to rename thread:", err);
        loadThreads();
      }
    },
    [api, loadThreads]
  );

  // ── Delete a thread ──
  const deleteThread = useCallback(
    async (id) => {
      messagesCacheRef.current.delete(id);
      try {
        await api.del(`/api/chat/threads/${id}`);
        setThreads((prev) => {
          const remaining = prev.filter((t) => t.id !== id);
          if (activeThreadId === id) {
            setFollowUps([]);
            if (remaining.length > 0) {
              selectThread(remaining[0].id);
            } else {
              setActiveThreadId(null);
              setMessages([]);
            }
          }
          return remaining;
        });
      } catch (err) {
        console.error("Failed to delete thread:", err);
      }
    },
    [activeThreadId, api, selectThread]
  );

  // ── Send message / regenerate / edit-and-resend and stream AI response ──
  const sendMessage = useCallback(
    async ({
      content,
      isRegenerate = false,
      editMessageIndex = null,
      editMessageId = null,
    }) => {
      if (!content.trim() || isStreaming) return;

      let threadId = activeThreadId;
      if (!threadId) {
        try {
          const { thread } = await api.post("/api/chat/threads", { title: content.slice(0, 60) });
          setThreads((prev) => [thread, ...prev]);
          setActiveThreadId(thread.id);
          threadId = thread.id;
        } catch (err) {
          console.error("Failed to create thread on send:", err);
          return;
        }
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;
      setFollowUps([]);

      const updateAndCache = (updater) => {
        setMessages((prev) => {
          const next = updater(prev);
          messagesCacheRef.current.set(threadId, next);
          return next;
        });
      };

      if (editMessageIndex !== null && editMessageIndex >= 0) {
        updateAndCache((prev) => [
          ...prev.slice(0, editMessageIndex),
          { role: "user", content, id: Date.now() },
          { role: "assistant", content: "", id: Date.now() + 1, streaming: true },
        ]);
      } else if (isRegenerate) {
        updateAndCache((prev) => {
          const list = [...prev];
          if (list.length > 0 && list[list.length - 1].role === "assistant") {
            list.pop();
          }
          return [
            ...list,
            { role: "assistant", content: "", id: Date.now(), streaming: true },
          ];
        });
      } else {
        const userMsg = { role: "user", content, id: Date.now() };
        const assistantMsg = { role: "assistant", content: "", id: Date.now() + 1, streaming: true };
        updateAndCache((prev) => [...prev, userMsg, assistantMsg]);
      }

      setIsStreaming(true);

      try {
        const reader = await api.stream(
          `/api/chat/threads/${threadId}/stream`,
          {
            message: content,
            regenerate: isRegenerate,
            persona,
            editMessageId,
          },
          controller.signal
        );
        const decoder = new TextDecoder();
        let sseBuffer = "";

        const processSseLine = (rawLine) => {
          const line = rawLine.trim();
          if (!line.startsWith("data: ")) return;
          try {
            const data = JSON.parse(line.slice(6));
            if (data.type === "token") {
              updateAndCache((prev) => {
                const lastIdx = prev.length - 1;
                if (lastIdx < 0 || prev[lastIdx].role !== "assistant") return prev;
                const updated = [...prev];
                updated[lastIdx] = {
                  ...updated[lastIdx],
                  content: updated[lastIdx].content + data.content,
                };
                return updated;
              });
            } else if (data.type === "done") {
              updateAndCache((prev) => {
                const updated = [...prev];
                const lastIdx = updated.length - 1;
                if (lastIdx >= 0 && updated[lastIdx].role === "assistant") {
                  updated[lastIdx] = {
                    ...updated[lastIdx],
                    id: data.assistantMessageId || updated[lastIdx].id,
                    streaming: false,
                  };
                }
                if (data.userMessageId && lastIdx - 1 >= 0 && updated[lastIdx - 1].role === "user") {
                  updated[lastIdx - 1] = {
                    ...updated[lastIdx - 1],
                    id: data.userMessageId,
                  };
                }
                return updated.map((m) => (m.streaming ? { ...m, streaming: false } : m));
              });
              loadThreads();
            } else if (data.type === "followups") {
              if (Array.isArray(data.suggestions)) {
                setFollowUps(data.suggestions);
              }
            } else if (data.type === "error") {
              updateAndCache((prev) => {
                const lastIdx = prev.length - 1;
                if (lastIdx < 0 || prev[lastIdx].role !== "assistant") return prev;
                const updated = [...prev];
                updated[lastIdx] = {
                  ...updated[lastIdx],
                  content: data.message || "⚠️ Sorry, something went wrong. Please try again.",
                  streaming: false,
                };
                return updated;
              });
            }
          } catch {
            /* skip malformed SSE payload */
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          sseBuffer += decoder.decode(value, { stream: true });
          const lines = sseBuffer.split("\n");
          sseBuffer = lines.pop() || "";

          for (const line of lines) {
            processSseLine(line);
          }
        }

        sseBuffer += decoder.decode();
        if (sseBuffer.trim()) {
          processSseLine(sseBuffer);
        }
      } catch (err) {
        if (err.name === "AbortError") {
          return;
        }
        console.error("Stream error:", err);
        updateAndCache((prev) => {
          const lastIdx = prev.length - 1;
          if (lastIdx < 0 || prev[lastIdx].role !== "assistant") return prev;
          const updated = [...prev];
          updated[lastIdx] = {
            ...updated[lastIdx],
            content: updated[lastIdx].content || "⚠️ Connection error. Please try again.",
            streaming: false,
          };
          return updated;
        });
      } finally {
        setIsStreaming(false);
        abortControllerRef.current = null;
      }
    },
    [activeThreadId, api, isStreaming, loadThreads, persona]
  );

  // ── Regenerate response for the last user prompt ──
  const regenerateLastResponse = useCallback(() => {
    if (isStreaming || messages.length === 0) return;
    const lastUserMsg = [...messages].reverse().find((m) => m.role === "user");
    if (lastUserMsg) {
      sendMessage({ content: lastUserMsg.content, isRegenerate: true });
    }
  }, [isStreaming, messages, sendMessage]);

  // ── Edit & Resend an earlier user message ──
  const editAndResendMessage = useCallback(
    (msgIndex, newContent) => {
      if (isStreaming || !newContent.trim()) return;
      const targetMsg = messages[msgIndex];
      if (!targetMsg || targetMsg.role !== "user") return;
      sendMessage({
        content: newContent.trim(),
        editMessageIndex: msgIndex,
        editMessageId: typeof targetMsg.id === "string" ? targetMsg.id : null,
      });
    },
    [isStreaming, messages, sendMessage]
  );

  return (
    <ChatContext.Provider
      value={{
        threads,
        activeThreadId,
        setActiveThreadId,
        messages,
        setMessages,
        persona,
        setPersona,
        followUps,
        isStreaming,
        isLoadingThreads,
        isLoadingMessages,
        ensureChatLoaded,
        loadThreads,
        selectThread,
        createNewChat,
        renameThread,
        deleteThread,
        sendMessage,
        stopGeneration,
        regenerateLastResponse,
        editAndResendMessage,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error("useChat must be used within a ChatProvider");
  }
  return context;
}
