import { useEffect, useRef, useState } from "react";
import {
  Sparkles,
  Bot,
  Copy,
  Check,
  RotateCcw,
  ArrowDown,
  Pencil,
  CornerDownLeft,
} from "lucide-react";
import MarkdownRenderer from "./MarkdownRenderer";

function AssistantMessage({ msg, isLast, onRegenerate }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(msg.content || "");
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  return (
    <div className="flex gap-3 sm:gap-4 max-w-full w-full">
      <div className="w-8 h-8 shrink-0 rounded-xl bg-linear-to-br from-violet-600 to-indigo-600 flex items-center justify-center shadow-md shadow-violet-500/10 mt-1">
        <Sparkles size={15} className="text-white" />
      </div>

      <div className="pt-0.5 min-w-0 flex-1">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-[12px] font-semibold text-gray-300 uppercase tracking-wider">
            Promptix AI
          </span>
          {msg.streaming && (
            <span className="text-[10px] text-violet-400 font-mono flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
              Generating...
            </span>
          )}
        </div>

        {/* Markdown Rendered Content */}
        <MarkdownRenderer content={msg.content} isStreaming={msg.streaming} />

        {/* Message Action Toolbar (shown when not streaming) */}
        {!msg.streaming && msg.content && (
          <div className="mt-3 flex items-center gap-1.5 pt-1 text-gray-500">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-white/5 hover:text-gray-300 text-xs transition-colors cursor-pointer"
              title="Copy response"
            >
              {copied ? (
                <>
                  <Check size={13} className="text-emerald-400" />
                  <span className="text-emerald-400 text-[11px] font-medium">Copied</span>
                </>
              ) : (
                <>
                  <Copy size={13} />
                  <span className="text-[11px]">Copy</span>
                </>
              )}
            </button>

            {isLast && onRegenerate && (
              <button
                onClick={onRegenerate}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-white/5 hover:text-gray-300 text-xs transition-colors cursor-pointer group/regen"
                title="Regenerate this response"
              >
                <RotateCcw
                  size={13}
                  className="group-hover/regen:-rotate-45 transition-transform duration-200"
                />
                <span className="text-[11px]">Regenerate</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function UserMessage({ msg, index, isStreaming, onEditResend }) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(msg.content);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setDraft(msg.content);
  }, [msg.content]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(msg.content || "");
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  const handleSubmitEdit = () => {
    if (!draft.trim() || draft.trim() === msg.content.trim()) {
      setIsEditing(false);
      return;
    }
    setIsEditing(false);
    onEditResend?.(index, draft.trim());
  };

  if (isEditing) {
    return (
      <div className="w-full max-w-[85%] sm:max-w-[75%] bg-[#0F1523] border border-violet-500/40 rounded-2xl p-3 space-y-2.5 shadow-xl">
        <textarea
          autoFocus
          rows={3}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSubmitEdit();
            } else if (e.key === "Escape") {
              setIsEditing(false);
              setDraft(msg.content);
            }
          }}
          className="w-full bg-[#050812] border border-white/10 rounded-xl p-2.5 text-sm text-white outline-none focus:border-violet-500/50 resize-none"
        />
        <div className="flex items-center justify-end gap-2">
          <button
            onClick={() => {
              setIsEditing(false);
              setDraft(msg.content);
            }}
            className="px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-gray-300 cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmitEdit}
            className="px-3.5 py-1 rounded-lg bg-linear-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-xs font-semibold text-white cursor-pointer"
          >
            Save & Submit
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="group flex flex-col items-end max-w-[85%] sm:max-w-[75%]">
      <div className="bg-[#1e2434] border border-white/10 text-gray-100 rounded-2xl rounded-tr-xs px-4 sm:px-5 py-2.5 sm:py-3 shadow-md whitespace-pre-wrap leading-relaxed text-[14.5px] break-words">
        {msg.content}
      </div>

      {!isStreaming && (
        <div className="mt-1 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity pr-1">
          <button
            onClick={handleCopy}
            className="p-1 rounded-md text-gray-500 hover:text-gray-200 hover:bg-white/5 cursor-pointer"
            title="Copy message"
          >
            {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
          </button>
          {onEditResend && (
            <button
              onClick={() => setIsEditing(true)}
              className="p-1 rounded-md text-gray-500 hover:text-violet-300 hover:bg-violet-500/10 cursor-pointer"
              title="Edit and resend"
            >
              <Pencil size={12} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function ChatWindow({
  messages,
  followUps = [],
  isStreaming,
  isLoadingMessages,
  onSendPrompt,
  onRegenerate,
  onEditResend,
}) {
  const scrollContainerRef = useRef(null);
  const isNearBottomRef = useRef(true);
  const prevMsgCountRef = useRef(0);
  const [showScrollButton, setShowScrollButton] = useState(false);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    isNearBottomRef.current = distanceFromBottom < 100;
    setShowScrollButton(distanceFromBottom > 180);
  };

  const scrollToBottom = (behavior = "smooth") => {
    const el = scrollContainerRef.current;
    if (!el) return;
    isNearBottomRef.current = true;
    setShowScrollButton(false);
    el.scrollTo({ top: el.scrollHeight, behavior });
  };

  // Smart auto-scroll: follow new user sends or tokens ONLY if user hasn't scrolled up to read
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const newMsgAdded = messages.length > prevMsgCountRef.current;
    const latestIsUser = messages.at(-1)?.role === "user";
    prevMsgCountRef.current = messages.length;

    if (newMsgAdded && latestIsUser) {
      isNearBottomRef.current = true;
    }

    if (isNearBottomRef.current) {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: isStreaming ? "auto" : "smooth",
      });
    }
  }, [messages, followUps, isStreaming]);

  if (isLoadingMessages) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="flex items-center gap-3 text-gray-500">
          <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
          <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
          <span className="w-2 h-2 bg-violet-400 rounded-full animate-bounce" />
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex-1 min-h-0 flex flex-col">
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 min-h-0 overflow-y-auto w-full no-scrollbar px-4 sm:px-6"
      >
        {messages.length === 0 ? (
          // ── EMPTY STATE ──
          <div className="h-full flex flex-col items-center justify-center max-w-2xl mx-auto text-center px-4 py-8">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-600/20 to-indigo-600/20 border border-violet-500/30 flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(139,92,246,0.15)]">
              <Bot size={32} className="text-violet-400" />
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mb-3">
              How can I help you today?
            </h2>
            <p className="text-gray-400 max-w-md mb-8 text-sm leading-relaxed">
              I am Promptix AI — switch modes above, type <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-violet-300 font-mono text-xs">/</kbd> for prompt templates, or use your mic to speak.
            </p>
            <div className="flex flex-wrap gap-2.5 justify-center max-w-lg">
              {[
                "Explain React hooks with examples",
                "Write a Python web scraper",
                "Create a clean SQL schema",
                "Draft a professional cold email",
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => onSendPrompt({ content: suggestion })}
                  className="px-3.5 py-2 text-xs sm:text-sm rounded-xl border border-white/[0.08] text-gray-300 hover:text-white hover:border-violet-500/40 hover:bg-violet-500/10 transition-all duration-200 cursor-pointer shadow-xs"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          // ── MESSAGE LIST ──
          <div className="max-w-2xl mx-auto py-6 sm:py-8 space-y-6 sm:space-y-7">
            {messages.map((msg, index) => {
              const isLastAssistant =
                msg.role === "assistant" &&
                (index === messages.length - 1 ||
                  (index === messages.length - 2 && messages[messages.length - 1].role === "user"));

              return (
                <div
                  key={msg.id || index}
                  className={`flex w-full ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  {msg.role === "assistant" ? (
                    <AssistantMessage
                      msg={msg}
                      isLast={isLastAssistant}
                      onRegenerate={onRegenerate}
                    />
                  ) : (
                    <UserMessage
                      msg={msg}
                      index={index}
                      isStreaming={isStreaming}
                      onEditResend={onEditResend}
                    />
                  )}
                </div>
              );
            })}

            {/* Streaming dots */}
            {isStreaming && messages.at(-1)?.role !== "assistant" && (
              <div className="flex gap-4 max-w-[85%] justify-start">
                <div className="w-8 h-8 shrink-0 rounded-xl bg-gradient-to-br from-violet-600/50 to-indigo-600/50 flex items-center justify-center">
                  <Sparkles size={14} className="text-white/50 animate-pulse" />
                </div>
                <div className="pt-2 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
                  <span className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
                  <span className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce" />
                </div>
              </div>
            )}

            {/* Smart Follow-Up Chips */}
            {!isStreaming && followUps.length > 0 && messages.at(-1)?.role === "assistant" && (
              <div className="pl-11 pt-1 flex flex-wrap items-center gap-2">
                {followUps.map((chip, idx) => (
                  <button
                    key={idx}
                    onClick={() => onSendPrompt({ content: chip })}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0B101A] hover:bg-violet-600/20 border border-[#1e2434] hover:border-violet-500/40 text-xs text-gray-300 hover:text-white transition-all cursor-pointer"
                  >
                    <CornerDownLeft size={11} className="text-violet-400 shrink-0" />
                    <span>{chip}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Scroll to Bottom Floating Pill */}
      {showScrollButton && messages.length > 0 && (
        <button
          onClick={() => scrollToBottom("smooth")}
          className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0F1523]/95 hover:bg-violet-600/90 border border-white/15 text-xs font-medium text-gray-200 hover:text-white shadow-xl backdrop-blur-md transition-all cursor-pointer"
          title="Jump to latest messages"
        >
          <ArrowDown size={13} />
          <span>Scroll to bottom</span>
        </button>
      )}
    </div>
  );
}
