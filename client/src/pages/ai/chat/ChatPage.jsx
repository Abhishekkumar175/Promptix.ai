import { useState, useEffect, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useChat } from "../../../context/ChatContext";
import ChatWindow from "./ChatWindow";
import ChatInput from "./ChatInput";
import {
  History,
  Plus,
  X,
  MessageSquare,
  Trash2,
  MessagesSquare,
  Clock,
  Search,
  Pencil,
  Check,
  Download,
  Sparkles,
  Code2,
  GraduationCap,
  Cpu,
} from "lucide-react";

const PERSONAS = [
  { id: "general", label: "General", icon: Sparkles },
  { id: "architect", label: "Code Architect", icon: Code2 },
  { id: "tutor", label: "Concise Tutor", icon: GraduationCap },
  { id: "system", label: "System Designer", icon: Cpu },
];

export default function ChatPage() {
  const {
    threads,
    activeThreadId,
    messages,
    persona,
    setPersona,
    followUps,
    isStreaming,
    isLoadingMessages,
    isLoadingThreads,
    ensureChatLoaded,
    sendMessage,
    selectThread,
    createNewChat,
    renameThread,
    deleteThread,
    stopGeneration,
    regenerateLastResponse,
    editAndResendMessage,
  } = useChat();

  const location = useLocation();
  const navigate = useNavigate();

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [prefillPrompt, setPrefillPrompt] = useState("");
  const [threadSearch, setThreadSearch] = useState("");
  const [editingThreadId, setEditingThreadId] = useState(null);
  const [editingTitle, setEditingTitle] = useState("");

  const activeThread = threads.find((t) => t.id === activeThreadId);

  // Lazy-init chat on mount (single /api/chat/init round-trip) and consume router state
  useEffect(() => {
    const reqThreadId = location.state?.threadId || null;
    ensureChatLoaded(reqThreadId);

    if (location.state?.prefillPrompt) {
      setPrefillPrompt(location.state.prefillPrompt);
      createNewChat();
    }

    if (location.state?.prefillPrompt || location.state?.threadId) {
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]);

  const handlePrefillConsumed = useCallback(() => {
    setPrefillPrompt("");
  }, []);

  // Close drawer on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        if (editingThreadId) {
          setEditingThreadId(null);
        } else {
          setIsDrawerOpen(false);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editingThreadId]);

  const handleSelectThread = (threadId) => {
    if (editingThreadId === threadId) return;
    selectThread(threadId);
    setIsDrawerOpen(false);
  };

  const handleCreateNewChat = () => {
    createNewChat();
    setIsDrawerOpen(false);
  };

  const handleStartRename = (chat, e) => {
    e.stopPropagation();
    setEditingThreadId(chat.id);
    setEditingTitle(chat.title || "");
  };

  const handleSaveRename = (e) => {
    e?.stopPropagation();
    if (editingThreadId && editingTitle.trim()) {
      renameThread(editingThreadId, editingTitle);
    }
    setEditingThreadId(null);
  };

  const handleExportMarkdown = () => {
    if (!messages.length) return;
    const title = activeThread?.title || "Promptix Chat";
    const lines = [`# ${title}\n`, `_Exported from Promptix.ai_\n\n---\n`];
    for (const m of messages) {
      const speaker = m.role === "user" ? "You" : "Promptix AI";
      lines.push(`\n## ${speaker}\n\n${m.content}\n`);
    }
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeName = title.replace(/[^a-z0-9_-]/gi, "_").slice(0, 48) || "promptix_chat";
    a.href = url;
    a.download = `${safeName}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredThreads = threads.filter((t) =>
    (t.title || "").toLowerCase().includes(threadSearch.trim().toLowerCase())
  );

  return (
    <div className="h-full w-full flex flex-col bg-[#050812] overflow-hidden text-white relative">
      {/* Background ambient glows */}
      <div className="absolute top-0 right-1/4 w-[400px] h-[400px] bg-violet-600/10 rounded-full blur-[120px] pointer-events-none z-0" />
      <div className="absolute bottom-[-10%] left-[-10%] w-[500px] h-[500px] bg-indigo-600/10 rounded-full blur-[120px] pointer-events-none z-0" />

      {/* TOP HEADER BAR */}
      <header className="min-h-14 px-4 sm:px-6 py-2 border-b border-[#1e2434] bg-[#050812]/90 backdrop-blur-md flex flex-wrap items-center justify-between gap-3 shrink-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          {/* History Drawer Trigger Button */}
          <button
            onClick={() => setIsDrawerOpen(true)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-violet-500/30 text-gray-300 hover:text-white text-xs font-medium transition-all shadow-xs cursor-pointer group shrink-0"
            title="Open Chat History"
          >
            <History size={14} className="text-violet-400 group-hover:rotate-[-25deg] transition-transform duration-300" />
            <span className="font-semibold">History</span>
            {threads.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-violet-600/25 border border-violet-500/30 text-[10px] font-mono text-violet-300">
                {threads.length}
              </span>
            )}
          </button>

          <div className="w-[1px] h-4 bg-white/10 shrink-0" />

          {/* Active Conversation Title */}
          <div className="min-w-0 flex items-center gap-2">
            <h1 className="text-sm font-semibold text-white truncate max-w-[140px] sm:max-w-[200px] md:max-w-xs">
              {activeThread?.title || "New Chat"}
            </h1>
          </div>
        </div>

        {/* Center/Right: AI Persona Mode Selector + Export + New Chat */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-[#0B101A] border border-[#1e2434]">
            {PERSONAS.map((p) => {
              const Icon = p.icon;
              const active = persona === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => setPersona(p.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-violet-600/25 text-violet-200 border border-violet-500/35 shadow-xs"
                      : "text-gray-400 hover:text-gray-200 border border-transparent"
                  }`}
                  title={`Switch mode to ${p.label}`}
                >
                  <Icon size={12} className={active ? "text-violet-400" : "text-gray-500"} />
                  <span>{p.label}</span>
                </button>
              );
            })}
          </div>

          {messages.length > 0 && (
            <button
              onClick={handleExportMarkdown}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-all cursor-pointer"
              title="Export chat as Markdown (.md)"
            >
              <Download size={13} className="text-violet-400" />
              <span className="hidden sm:inline">Export .md</span>
            </button>
          )}

          <button
            onClick={handleCreateNewChat}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-200 hover:text-white bg-white/5 hover:bg-violet-600/20 border border-white/10 hover:border-violet-500/30 rounded-xl transition-all shadow-xs cursor-pointer"
            title="Start a new chat"
          >
            <Plus size={14} className="text-violet-400" />
            <span className="hidden sm:inline">New Chat</span>
          </button>
        </div>
      </header>

      {/* Mobile Persona Bar */}
      <div className="md:hidden px-4 py-2 border-b border-[#1e2434] bg-[#050812]/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 z-10">
        {PERSONAS.map((p) => {
          const Icon = p.icon;
          const active = persona === p.id;
          return (
            <button
              key={p.id}
              onClick={() => setPersona(p.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-all cursor-pointer ${
                active
                  ? "bg-violet-600/25 text-violet-200 border border-violet-500/35"
                  : "bg-[#0B101A] text-gray-400 border border-white/5"
              }`}
            >
              <Icon size={12} />
              <span>{p.label}</span>
            </button>
          );
        })}
      </div>

      {/* MAIN CHAT CANVAS */}
      <div className="flex-1 min-h-0 flex flex-col relative z-10 overflow-hidden">
        <ChatWindow
          messages={messages}
          followUps={followUps}
          isStreaming={isStreaming}
          isLoadingMessages={isLoadingMessages}
          onSendPrompt={sendMessage}
          onRegenerate={regenerateLastResponse}
          onEditResend={editAndResendMessage}
        />
        <div className="p-3 sm:p-4 md:p-5 w-full max-w-2xl mx-auto shrink-0">
          <ChatInput
            onSend={sendMessage}
            isTyping={isStreaming}
            onStop={stopGeneration}
            prefillPrompt={prefillPrompt}
            onPrefillConsumed={handlePrefillConsumed}
          />
        </div>
      </div>

      {/* ─── SLIDE-OVER HISTORY DRAWER ─── */}
      {isDrawerOpen && (
        <div
          onClick={() => setIsDrawerOpen(false)}
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 transition-opacity animate-in fade-in duration-200"
        />
      )}

      <div
        className={`fixed inset-y-0 left-0 w-[330px] max-w-[85vw] bg-[#070b16] border-r border-[#1e2434] z-50 flex flex-col shadow-2xl transition-transform duration-300 ease-in-out ${
          isDrawerOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Drawer Header */}
        <div className="h-14 px-4 border-b border-white/10 flex items-center justify-between shrink-0 bg-[#050812]">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-violet-600/20 border border-violet-500/30 flex items-center justify-center">
              <MessagesSquare size={14} className="text-violet-400" />
            </div>
            <h2 className="text-sm font-semibold text-white">Chat History</h2>
            <span className="text-[10px] font-mono text-gray-500 bg-white/5 px-1.5 py-0.5 rounded">
              {threads.length}
            </span>
          </div>

          <button
            onClick={() => setIsDrawerOpen(false)}
            className="p-1.5 text-gray-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
            title="Close (Esc)"
          >
            <X size={16} />
          </button>
        </div>

        {/* New Chat + Search */}
        <div className="p-4 pb-2 space-y-2.5 shrink-0">
          <button
            onClick={handleCreateNewChat}
            className="w-full relative group overflow-hidden rounded-xl bg-linear-to-r from-violet-600 to-indigo-600 p-[1px] shadow-lg shadow-violet-600/20 cursor-pointer"
          >
            <div className="flex items-center justify-center gap-2 bg-[#0B101A] group-hover:bg-transparent py-2.5 px-3 rounded-[11px] text-xs font-semibold text-white transition-colors duration-200">
              <Plus size={14} className="text-violet-400 group-hover:text-white transition-colors" />
              <span>Start New Chat</span>
            </div>
          </button>

          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              value={threadSearch}
              onChange={(e) => setThreadSearch(e.target.value)}
              placeholder="Search conversations..."
              className="w-full pl-8 pr-7 py-2 rounded-xl bg-[#050812] border border-[#1e2434] focus:border-violet-500/40 outline-none text-xs text-white placeholder:text-gray-500"
            />
            {threadSearch && (
              <button
                onClick={() => setThreadSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white cursor-pointer"
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>

        {/* Section Label */}
        <div className="px-4 pt-2 pb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-gray-500 shrink-0">
          <span className="flex items-center gap-1.5">
            <Clock size={11} />
            Recent Conversations
          </span>
          {threadSearch && (
            <span className="font-mono text-violet-400">{filteredThreads.length} found</span>
          )}
        </div>

        {/* Scrollable Threads List */}
        <div className="flex-1 overflow-y-auto no-scrollbar p-3 space-y-1">
          {isLoadingThreads ? (
            <div className="space-y-2 p-1">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-10 rounded-xl bg-white/[0.04] animate-pulse" />
              ))}
            </div>
          ) : filteredThreads.length === 0 ? (
            <div className="text-center py-12 px-4">
              <MessageSquare size={28} className="mx-auto text-gray-600 mb-2 opacity-50" />
              <p className="text-xs text-gray-400 font-medium">
                {threadSearch ? "No matching chats" : "No previous chats"}
              </p>
              <p className="text-[11px] text-gray-600 mt-1">
                {threadSearch ? "Try another keyword." : "Start a new conversation anytime."}
              </p>
            </div>
          ) : (
            filteredThreads.map((chat) => {
              const isActive = activeThreadId === chat.id;
              const isEditing = editingThreadId === chat.id;

              return (
                <div
                  key={chat.id}
                  onClick={() => handleSelectThread(chat.id)}
                  className={`group flex items-center gap-2 px-3 py-2.5 rounded-xl cursor-pointer transition-all duration-200 ${
                    isActive
                      ? "bg-violet-600/20 text-white font-medium border border-violet-500/30 shadow-[0_0_15px_rgba(139,92,246,0.15)]"
                      : "text-gray-300 hover:text-white hover:bg-white/[0.05] border border-transparent"
                  }`}
                >
                  <MessageSquare
                    size={14}
                    className={`shrink-0 transition-colors ${
                      isActive ? "text-violet-400" : "text-gray-500 group-hover:text-gray-300"
                    }`}
                  />

                  {isEditing ? (
                    <div
                      className="flex items-center gap-1 flex-1 min-w-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        autoFocus
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleSaveRename(e);
                          if (e.key === "Escape") setEditingThreadId(null);
                        }}
                        className="flex-1 min-w-0 px-2 py-1 rounded-md bg-[#050812] border border-violet-500/50 text-xs text-white outline-none"
                      />
                      <button
                        onClick={handleSaveRename}
                        className="p-1 text-emerald-400 hover:bg-emerald-500/15 rounded cursor-pointer"
                        title="Save title"
                      >
                        <Check size={13} />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingThreadId(null);
                        }}
                        className="p-1 text-gray-400 hover:text-white hover:bg-white/10 rounded cursor-pointer"
                        title="Cancel"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="truncate flex-1 text-xs tracking-wide">{chat.title}</span>

                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                        <button
                          onClick={(e) => handleStartRename(chat, e)}
                          className="p-1 text-gray-400 hover:text-violet-300 hover:bg-violet-500/15 rounded-lg transition-all cursor-pointer"
                          title="Rename chat"
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteThread(chat.id);
                          }}
                          className="p-1 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all cursor-pointer"
                          title="Delete chat"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Drawer Footer Tip */}
        <div className="p-3 border-t border-white/5 text-center text-[10px] text-gray-500 bg-[#050812]/50 shrink-0">
          Press <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-gray-400 font-mono">Esc</kbd> to close
        </div>
      </div>
    </div>
  );
}
