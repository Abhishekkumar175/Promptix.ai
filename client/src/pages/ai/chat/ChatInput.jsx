import { useState, useRef, useEffect } from "react";
import { Send, Square, Mic, MicOff, Sparkles, X } from "lucide-react";
import { useApi } from "../../../hooks/useApi";

export default function ChatInput({
  onSend,
  isTyping,
  onStop,
  prefillPrompt,
  onPrefillConsumed,
}) {
  const api = useApi();

  const [text, setText] = useState("");
  const inputRef = useRef(null);

  // Slash (/) Prompt Picker state
  const [showSlashMenu, setShowSlashMenu] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [templatesLoaded, setTemplatesLoaded] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState(0);

  // Voice Input (Web Speech API) state
  const [isListening, setIsListening] = useState(false);
  const speechRecognitionRef = useRef(null);
  const speechBaseTextRef = useRef("");

  useEffect(() => {
    if (prefillPrompt) {
      setText(prefillPrompt);
      setShowSlashMenu(false);
      onPrefillConsumed?.();
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [prefillPrompt, onPrefillConsumed]);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.style.height = "auto";
      inputRef.current.style.height = `${Math.min(inputRef.current.scrollHeight, 160)}px`;
    }
  }, [text]);

  // Cleanup speech recognition on unmount
  useEffect(() => {
    return () => {
      speechRecognitionRef.current?.stop();
    };
  }, []);

  const ensureTemplatesLoaded = async () => {
    if (templatesLoaded) return;
    try {
      const res = await api.get("/api/templates?sort=trending");
      if (res.success && Array.isArray(res.templates)) {
        setTemplates(res.templates);
        setTemplatesLoaded(true);
      }
    } catch (err) {
      console.warn("Could not load slash templates:", err);
    }
  };

  // Detect leading "/" command to open Prompt Picker
  const slashQuery =
    showSlashMenu && text.startsWith("/") ? text.slice(1).toLowerCase() : "";

  const filteredTemplates = templates
    .filter((t) => {
      if (!slashQuery) return true;
      return (
        t.title?.toLowerCase().includes(slashQuery) ||
        t.category?.toLowerCase().includes(slashQuery) ||
        (t.tags || []).some((tag) => tag.toLowerCase().includes(slashQuery))
      );
    })
    .slice(0, 6);

  const handleInputChange = (val) => {
    setText(val);
    if (val.startsWith("/")) {
      setShowSlashMenu(true);
      setSelectedIdx(0);
      ensureTemplatesLoaded();
    } else if (showSlashMenu && !val.startsWith("/")) {
      setShowSlashMenu(false);
    }
  };

  const handleToggleSlashButton = () => {
    if (showSlashMenu) {
      setShowSlashMenu(false);
    } else {
      ensureTemplatesLoaded();
      setShowSlashMenu(true);
      setSelectedIdx(0);
    }
  };

  const handleSelectTemplate = (tpl) => {
    setText(tpl.prompt);
    setShowSlashMenu(false);
    api.post(`/api/templates/${tpl.id}/use`, {}).catch(() => {});
    setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
  };

  const toggleVoiceInput = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Speech recognition requires Chrome or Edge.");
      return;
    }

    if (isListening) {
      speechRecognitionRef.current?.stop();
      setIsListening(false);
      speechBaseTextRef.current = "";
      return;
    }

    try {
      speechBaseTextRef.current = text.trim() ? text.trim() + " " : "";
      const recognition = new SpeechRecognition();
      speechRecognitionRef.current = recognition;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => {
        setIsListening(false);
        speechBaseTextRef.current = "";
      };
      recognition.onerror = () => {
        setIsListening(false);
        speechBaseTextRef.current = "";
      };
      recognition.onresult = (event) => {
        let transcript = "";
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        const base = speechBaseTextRef.current;
        const combined = base ? `${base}${transcript}`.trim() : transcript.trim();
        if (combined) setText(combined);
      };
      recognition.start();
    } catch (err) {
      console.error("Mic start failed:", err);
      setIsListening(false);
    }
  };

  const handleSend = () => {
    if (!text.trim() || isTyping) return;
    if (isListening) {
      speechRecognitionRef.current?.stop();
      setIsListening(false);
    }
    setShowSlashMenu(false);
    onSend({ role: "user", content: text });
    setText("");
    speechBaseTextRef.current = "";
    if (inputRef.current) {
      inputRef.current.style.height = "auto";
    }
    setTimeout(() => {
      inputRef.current?.focus();
    }, 100);
  };

  const handleKeyDown = (e) => {
    if (showSlashMenu && filteredTemplates.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIdx((i) => (i + 1) % filteredTemplates.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIdx((i) => (i - 1 + filteredTemplates.length) % filteredTemplates.length);
        return;
      }
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSelectTemplate(filteredTemplates[selectedIdx] || filteredTemplates[0]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setShowSlashMenu(false);
        return;
      }
    }

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="relative group w-full">
      {/* Floating Slash Prompt Picker Popover */}
      {showSlashMenu && (
        <div className="absolute bottom-full left-0 right-0 mb-2 bg-[#0B101A]/95 backdrop-blur-xl border border-[#1e2434] rounded-2xl shadow-2xl overflow-hidden z-30">
          <div className="px-3.5 py-2 border-b border-white/10 flex items-center justify-between bg-[#050812]">
            <span className="text-[11px] font-bold uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
              <Sparkles size={12} className="text-violet-400" />
              Community Prompt Library
            </span>
            <button
              type="button"
              onClick={() => setShowSlashMenu(false)}
              className="p-1 rounded text-gray-400 hover:text-white cursor-pointer"
            >
              <X size={13} />
            </button>
          </div>

          <div className="max-h-60 overflow-y-auto no-scrollbar p-1.5 space-y-1">
            {filteredTemplates.length === 0 ? (
              <div className="py-5 text-center text-xs text-gray-500">
                {templatesLoaded ? "No matching templates found" : "Loading prompts..."}
              </div>
            ) : (
              filteredTemplates.map((tpl, idx) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleSelectTemplate(tpl)}
                  className={`w-full px-3 py-2 rounded-xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    idx === selectedIdx
                      ? "bg-violet-600/25 border border-violet-500/40 text-white"
                      : "hover:bg-white/[0.04] border border-transparent text-gray-300"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold truncate">{tpl.title}</p>
                    <p className="text-[11px] text-gray-500 truncate">{tpl.description}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[10px] font-mono text-violet-300 shrink-0">
                    {tpl.category}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* Background Glow */}
      <div className="absolute inset-0 bg-violet-600/10 rounded-2xl blur-xl opacity-0 group-focus-within:opacity-100 transition-opacity duration-500 pointer-events-none" />

      <div className="relative bg-[#0F1523] border border-white/10 rounded-2xl flex items-end p-1.5 sm:p-2 shadow-[0_10px_35px_rgba(0,0,0,0.45)] transition-all duration-300 focus-within:border-violet-500/50 focus-within:shadow-[0_0_20px_rgba(139,92,246,0.15)]">
        {/* Slash Prompt Library Button */}
        <button
          type="button"
          onClick={handleToggleSlashButton}
          className={`mb-0.5 ml-0.5 w-8 h-9 rounded-xl flex items-center justify-center font-mono text-sm font-bold transition-colors cursor-pointer shrink-0 ${
            showSlashMenu
              ? "bg-violet-600/25 text-violet-300 border border-violet-500/40"
              : "text-gray-400 hover:text-violet-300 hover:bg-white/5"
          }`}
          title="Insert Prompt Template (/)"
        >
          /
        </button>

        {/* Main Input Area */}
        <textarea
          ref={inputRef}
          value={text}
          onChange={(e) => handleInputChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={isListening ? "Listening..." : "Ask Promptix anything... (type / for prompts)"}
          className="flex-1 bg-transparent border-none outline-none text-white placeholder:text-gray-500 px-3 py-2.5 min-h-[44px] max-h-44 resize-none overflow-y-auto no-scrollbar text-[14.5px] leading-relaxed"
          rows={1}
        />

        {/* Mic + Send / Stop Actions */}
        <div className="shrink-0 pb-0.5 pr-0.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleVoiceInput}
            disabled={isTyping}
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer disabled:opacity-40 ${
              isListening
                ? "bg-rose-500/20 text-rose-400 border border-rose-500/40 animate-pulse"
                : "bg-white/[0.04] hover:bg-white/10 text-gray-400 hover:text-white border border-white/5"
            }`}
            title={isListening ? "Stop voice input" : "Speak with microphone"}
          >
            {isListening ? <MicOff size={15} /> : <Mic size={15} />}
          </button>

          {isTyping ? (
            <button
              onClick={onStop}
              className="w-9 h-9 rounded-xl flex items-center justify-center bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/40 transition-all duration-200 hover:scale-105 cursor-pointer shadow-[0_0_15px_rgba(239,68,68,0.25)]"
              title="Stop generating"
            >
              <Square size={13} className="fill-current" />
            </button>
          ) : (
            <button
              onClick={handleSend}
              disabled={!text.trim()}
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-300 ${
                !text.trim()
                  ? "bg-white/5 text-gray-600 cursor-not-allowed"
                  : "bg-linear-to-r from-violet-600 to-indigo-600 text-white shadow-[0_0_15px_rgba(139,92,246,0.5)] hover:scale-105 cursor-pointer"
              }`}
              title="Send message"
            >
              <Send
                size={15}
                className={`${text.trim() ? "translate-x-0.5 -translate-y-0.5" : ""} transition-transform duration-300`}
              />
            </button>
          )}
        </div>
      </div>

      {/* Disclaimer */}
      <div className="text-center mt-2.5 text-[10px] text-gray-600 font-medium">
        Promptix AI can make mistakes. Consider verifying important information.
      </div>
    </div>
  );
}
