import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowUp,
  ArrowDown,
  Square,
  Edit,
  Menu,
  Mic,
  MicOff,
  Paperclip,
  FileText,
  X,
  Globe,
  Download,
  Printer,
  FileCode,
  FileSpreadsheet,
  Loader2,
  Cpu
} from 'lucide-react';
import MessageItem from './MessageItem.jsx';
import ThemeSwitcher from './ThemeSwitcher.jsx';
import PersonaSelector from './PersonaSelector.jsx';
import { parseUploadedDocument } from '../utils/documentParser.js';
import { getStoredPersona } from '../utils/personas.js';

const STARTER_CARDS = [
  {
    title: 'Audit a user story',
    description: 'Score INVEST readiness and suggest Gherkin acceptance criteria.',
    prompt: 'Audit a user story: score INVEST readiness and suggest Gherkin acceptance criteria.'
  },
  {
    title: 'Draft a sprint retro',
    description: 'Generate a 60-minute agenda tailored for a distributed squad.',
    prompt: 'Draft a sprint retro: create a 60-minute agenda tailored for a distributed squad.'
  },
  {
    title: 'Summarize a blocker',
    description: 'Turn raw delivery notes into a clear stakeholder update with 48h SLA.',
    prompt: 'Summarize a blocker: turn raw delivery notes into a clear stakeholder update with a 48h SLA.'
  }
];

function getShortModelName(modelId = '') {
  const lower = modelId.toLowerCase();
  if (lower.includes('gpt-oss') || lower.includes('120b')) return '120B';
  if (lower.includes('llama') && lower.includes('70b')) return '70B';
  if (lower.includes('deepseek') || lower.includes('r1')) return 'R1';
  return 'AI';
}

function formatTokenEstimate(charCount = 0) {
  if (!charCount || charCount <= 0) return '~0 tokens';
  const tokens = Math.max(1, Math.round(charCount / 4));
  if (tokens < 1000) return `~${tokens} tokens`;
  const k = tokens / 1000;
  const formatted = k >= 10 ? Math.round(k) : Number(k.toFixed(1));
  return `~${formatted}k tokens`;
}

export default function ChatView({
  messages,
  isGenerating,
  onSend,
  onStop,
  onRegenerate,
  currentTitle,
  selectedModel,
  onOpenSidebar,
  onNewChat,
  isSearchingWeb,
  theme,
  onChangeTheme,
  draftPrompt,
  onClearDraft,
  onOpenCommandPalette,
  isDemo
}) {
  const [input, setInput] = useState('');
  const [attachedFile, setAttachedFile] = useState(null);
  const [isParsingDocument, setIsParsingDocument] = useState(false);
  const [parseStatus, setParseStatus] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speechNotice, setSpeechNotice] = useState('');
  const [webSearchEnabled, setWebSearchEnabled] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [currentPersona, setCurrentPersona] = useState(() => getStoredPersona());
  const [showJumpToBottom, setShowJumpToBottom] = useState(false);

  const scrollContainerRef = useRef(null);
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const exportMenuRef = useRef(null);
  const starterGridRef = useRef(null);

  // Populate composer when launched from Templates or Starter Cards
  useEffect(() => {
    if (draftPrompt) {
      setInput(draftPrompt);
      onClearDraft?.();
      requestAnimationFrame(() => textareaRef.current?.focus());
    }
  }, [draftPrompt, onClearDraft]);

  // Auto-scroll on new messages or streaming chunks when near bottom
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceFromBottom < 140) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setShowJumpToBottom(false);
    } else {
      setShowJumpToBottom(true);
    }
  }, [messages]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowJumpToBottom(distanceFromBottom > 120);
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    setShowJumpToBottom(false);
  };

  // Close Export menu on click-outside or Escape
  useEffect(() => {
    if (!showExportMenu) return;
    const handleClickOutside = (e) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target)) {
        setShowExportMenu(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setShowExportMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [showExportMenu]);

  // Auto-adjust textarea height
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
    }
  }, [input]);

  // Stop generation with Escape key
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && isGenerating) {
        onStop?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isGenerating, onStop]);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-US';
      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        if (transcript) {
          setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);
      recognitionRef.current = recognition;
    }
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) {
      setSpeechNotice('Voice input is not supported in this browser. Try Chrome or Safari.');
      return;
    }
    setSpeechNotice('');
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch {}
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsParsingDocument(true);
    setParseStatus('Inspecting document...');
    try {
      const parsed = await parseUploadedDocument(file, (msg) => setParseStatus(msg));
      setAttachedFile(parsed);
    } catch (err) {
      setSpeechNotice(`Could not process file: ${err.message}`);
    } finally {
      setIsParsingDocument(false);
      setParseStatus('');
      e.target.value = '';
    }
  };

  const handleSubmit = (e) => {
    e?.preventDefault();
    if ((!input.trim() && !attachedFile) || isGenerating || isParsingDocument) return;

    let fullPrompt = input.trim();
    if (attachedFile) {
      const docHeader = attachedFile.pages
        ? `[Attached PDF: ${attachedFile.name} (${attachedFile.pages} Pages, ${attachedFile.size})]\n\`\`\`\n${attachedFile.content}\n\`\`\``
        : attachedFile.lineCount
        ? `[Attached Document: ${attachedFile.name} (${attachedFile.lineCount} Lines, ${attachedFile.size})]\n\`\`\`\n${attachedFile.content}\n\`\`\``
        : `[Attached Document: ${attachedFile.name} (${attachedFile.size})]\n\`\`\`\n${attachedFile.content}\n\`\`\``;
      fullPrompt = `${docHeader}\n\n${input.trim() || 'Please analyze this document and summarize the key insights.'}`;
    }

    onSend(fullPrompt, {
      webSearch: webSearchEnabled,
      systemPrompt: currentPersona?.prompt || undefined
    });
    setInput('');
    setAttachedFile(null);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const populatePrompt = (promptText) => {
    setInput(promptText);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const exportMarkdown = () => {
    setShowExportMenu(false);
    if (messages.length === 0) return;
    const title = currentTitle || 'BalaGPT Conversation';
    let content = `# ${title}\n\n*Exported on ${new Date().toLocaleString()}*\n\n---\n\n`;
    messages.forEach((m) => {
      content += `### ${m.role === 'user' ? 'You' : 'BalaGPT'}\n\n${m.content}\n\n---\n\n`;
    });
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPDF = () => {
    setShowExportMenu(false);
    window.print();
  };

  const isEmpty = messages.length === 0;

  // Pointer-driven mint-emerald gradient border flashlight for starter cards
  useEffect(() => {
    if (!isEmpty || !starterGridRef.current) return;
    const cards = Array.from(starterGridRef.current.querySelectorAll('.flashlight-card'));
    if (cards.length === 0) return;

    const capable = window.matchMedia('(hover: hover) and (pointer: fine) and (forced-colors: none)');
    const radius = 255;
    const visible = new Set();
    let point = null;
    let frame = 0;

    const paint = () => {
      frame = 0;
      const readings = Array.from(visible).map((card) => [card, card.getBoundingClientRect()]);
      for (const [card, r] of readings) {
        const x = point ? point.x - r.left : 0;
        const y = point ? point.y - r.top : 0;
        const distance = Math.hypot(Math.max(0, -x, x - r.width), Math.max(0, -y, y - r.height));
        const near = Boolean(point) && capable.matches && distance < radius;
        if (near) {
          card.style.setProperty('--fx', `${x}px`);
          card.style.setProperty('--fy', `${y}px`);
        }
        card.classList.toggle('is-lit', near);
      }
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };

    const clear = () => {
      point = null;
      schedule();
    };

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          visible.add(entry.target);
        } else {
          visible.delete(entry.target);
          entry.target.classList.remove('is-lit');
        }
      }
      schedule();
    });
    for (const card of cards) observer.observe(card);

    const resizeObserver = new ResizeObserver(schedule);
    for (const card of cards) resizeObserver.observe(card);

    const onPointerMove = (e) => {
      if (e.pointerType === 'touch' || !capable.matches) {
        if (point) clear();
        return;
      }
      point = { x: e.clientX, y: e.clientY };
      schedule();
    };

    const onVisibilityChange = () => {
      if (document.hidden) clear();
    };

    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('scroll', schedule, { capture: true, passive: true });
    document.documentElement.addEventListener('pointerleave', clear);
    document.addEventListener('pointercancel', clear);
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', onVisibilityChange);
    capable.addEventListener('change', clear);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('scroll', schedule, { capture: true });
      document.documentElement.removeEventListener('pointerleave', clear);
      document.removeEventListener('pointercancel', clear);
      window.removeEventListener('blur', clear);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      capable.removeEventListener('change', clear);
      for (const card of cards) card.classList.remove('is-lit');
    };
  }, [isEmpty]);

  return (
    <div className="flex-1 flex flex-col h-full mint-ambient-bg relative overflow-hidden w-full min-w-0">
      {/* Top Header with Model Label, 5-Mode Theme Switcher & Model Pill */}
      <header className="px-4 sm:px-8 py-4 border-b border-mint-border/70 flex items-center justify-between gap-3 shrink-0 z-20 print:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenSidebar}
            aria-label="Open navigation menu"
            className="p-1.5 rounded-lg border border-mint-border bg-mint-surface text-mint-muted hover:text-mint-ink transition-colors md:hidden shrink-0"
          >
            <Menu size={18} />
          </button>

          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-display text-base font-semibold text-mint-ink truncate">
              {isEmpty ? 'BalaGPT' : currentTitle || 'BalaGPT'}
            </span>
            {isEmpty && (
              <span className="text-sm text-mint-muted font-mono hidden sm:inline">
                {getShortModelName(selectedModel)}
              </span>
            )}
            {isDemo && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-mint-wash border border-mint-border text-xs font-medium text-mint-muted shrink-0">
                Demo Mode
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {onOpenCommandPalette && (
            <button
              type="button"
              onClick={onOpenCommandPalette}
              aria-label="Open command palette (Command K)"
              title="Command Palette (⌘K)"
              className="theme-glass hidden sm:inline-flex items-center gap-1.5 h-9 px-2.5 rounded-full border border-mint-border bg-mint-surface text-xs font-mono text-mint-muted hover:text-mint-ink hover:border-mint-emerald transition-colors"
            >
              <span>⌘K</span>
            </button>
          )}

          <ThemeSwitcher theme={theme} onChangeTheme={onChangeTheme} />

          {!isEmpty && (
            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                onClick={() => setShowExportMenu((prev) => !prev)}
                aria-expanded={showExportMenu}
                aria-label="Export conversation"
                className="theme-glass inline-flex items-center justify-center gap-1.5 h-9 w-9 sm:w-auto sm:px-2.5 rounded-full border border-mint-border bg-mint-surface text-xs text-mint-muted hover:text-mint-ink transition-colors"
                title="Export conversation"
              >
                <Download size={14} />
                <span className="hidden sm:inline">Export</span>
              </button>
              {showExportMenu && (
                <div className="theme-glass absolute right-0 mt-1.5 w-44 rounded-xl border border-mint-border bg-mint-surface p-1 shadow-sm z-30">
                  <button
                    type="button"
                    onClick={exportMarkdown}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-mint-ink hover:bg-mint-wash text-left transition-colors"
                  >
                    <FileText size={14} className="text-mint-emerald" />
                    <span>Markdown (.md)</span>
                  </button>
                  <button
                    type="button"
                    onClick={exportPDF}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-mint-ink hover:bg-mint-wash text-left transition-colors"
                  >
                    <Printer size={14} className="text-mint-muted" />
                    <span>Print / PDF</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <span className="theme-glass hidden lg:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-mint-surface border border-mint-border font-mono text-xs text-mint-muted">
            <span className="w-1.5 h-1.5 rounded-full bg-mint-ready shrink-0" aria-hidden="true" />
            <span className="truncate max-w-[180px]">{selectedModel}</span>
          </span>
        </div>
      </header>

      {/* Main Content: Home Launchpad OR Active Chat */}
      <div className="relative flex-1 min-h-0 flex flex-col">
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto px-4 sm:px-8"
        >
          {isEmpty ? (
            <main className="min-h-full max-w-4xl mx-auto w-full flex flex-col justify-center gap-10 py-8">
              {/* Asymmetric Greeting + Emblem Header */}
              <div className="flex items-center justify-between gap-6 px-1">
                <div className="flex flex-col gap-1.5">
                  <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-mint-emerald">
                    Hello, Bala
                  </h1>
                  <p className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-mint-muted">
                    How can I help you today?
                  </p>
                </div>

                <div
                  className="theme-glass hidden sm:flex w-14 h-14 rounded-2xl bg-mint-wash border border-mint-border items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  <Cpu size={24} className="text-mint-emerald" />
                </div>
              </div>

            {/* 3 Workflow Starter Cards (populate composer on click) */}
            <section ref={starterGridRef} aria-label="Suggested workflows" className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full items-stretch">
              {STARTER_CARDS.map((card) => (
                <button
                  key={card.title}
                  type="button"
                  onClick={() => populatePrompt(card.prompt)}
                  className="flashlight-card theme-glass h-full min-h-[148px] p-5 rounded-2xl bg-mint-surface border border-mint-border shadow-sm transition-colors flex flex-col justify-between items-start text-left gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-emerald focus-visible:ring-offset-2"
                >
                  <span className="flashlight-lamp" aria-hidden="true" />
                  <div className="flex flex-col gap-2">
                    <h2 className="font-display text-sm font-semibold text-mint-ink">{card.title}</h2>
                    <p className="text-xs text-mint-muted leading-relaxed">{card.description}</p>
                  </div>
                  <Edit size={15} className="self-end text-mint-muted" aria-hidden="true" />
                </button>
              ))}
            </section>
          </main>
        ) : (
          <div className="max-w-3xl mx-auto w-full py-6 pb-10 flex flex-col gap-5">
            {messages.map((msg, index) => {
              const isLast = index === messages.length - 1;
              return (
                <MessageItem
                  key={msg.id || index}
                  message={msg}
                  isStreaming={isGenerating && isLast && msg.role === 'assistant'}
                  canRegenerate={!isGenerating && isLast && msg.role === 'assistant'}
                  onRegenerate={onRegenerate}
                />
              );
            })}

            {isSearchingWeb && (
              <div className="inline-flex items-center gap-2 rounded-xl bg-mint-wash border border-mint-border px-3.5 py-2 text-xs text-mint-emerald w-fit">
                <Globe size={14} className="animate-spin" />
                <span>Searching the web for live context...</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
        </div>

        {!isEmpty && showJumpToBottom && (
          <button
            type="button"
            onClick={scrollToBottom}
            aria-label="Jump to bottom"
            className="theme-glass absolute bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-mint-border bg-mint-surface text-xs font-medium text-mint-ink hover:bg-mint-wash shadow-sm transition-colors z-10 print:hidden"
          >
            <ArrowDown size={14} className="text-mint-emerald" />
            <span>Jump to bottom</span>
          </button>
        )}
      </div>

      {/* Bottom Docked Composer */}
      <footer className="px-4 sm:px-8 pb-5 pt-2 max-w-4xl mx-auto w-full flex flex-col gap-2 shrink-0 print:hidden">
        {speechNotice && (
          <div
            role="status"
            className="inline-flex items-center justify-between gap-2 rounded-xl border border-mint-border bg-mint-surface px-3 py-2 text-xs text-mint-ink w-full sm:w-fit"
          >
            <div className="flex items-center gap-2 min-w-0">
              <MicOff size={14} className="text-mint-muted shrink-0" />
              <span>{speechNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setSpeechNotice('')}
              aria-label="Dismiss notice"
              className="text-mint-muted hover:text-mint-ink p-1 rounded-lg shrink-0"
            >
              <X size={13} />
            </button>
          </div>
        )}
        {isParsingDocument && (
          <div className="inline-flex items-center gap-2 rounded-xl bg-mint-wash border border-mint-border px-3 py-1.5 text-xs text-mint-ink w-fit">
            <Loader2 size={14} className="animate-spin text-mint-emerald shrink-0" />
            <span>{parseStatus || 'Extracting document text...'}</span>
          </div>
        )}

        {attachedFile && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-mint-border bg-mint-surface px-3 py-1.5 text-xs text-mint-ink w-fit max-w-full">
            {attachedFile.type === 'pdf' ? (
              <FileText size={14} className="text-mint-emerald shrink-0" />
            ) : attachedFile.type === 'spreadsheet' ? (
              <FileSpreadsheet size={14} className="text-mint-emerald shrink-0" />
            ) : (
              <FileCode size={14} className="text-mint-emerald shrink-0" />
            )}
            <span className="font-medium truncate max-w-[180px] sm:max-w-xs">{attachedFile.name}</span>
            <span className="text-[11px] text-mint-muted font-mono shrink-0">
              ({attachedFile.size} · {formatTokenEstimate(attachedFile.charCount ?? attachedFile.content?.length ?? 0)})
            </span>
            <button
              type="button"
              onClick={() => setAttachedFile(null)}
              className="text-mint-muted hover:text-mint-ink p-0.5 rounded"
              aria-label="Remove attachment"
            >
              <X size={13} />
            </button>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="theme-glass w-full rounded-2xl bg-mint-surface border border-mint-border px-3 sm:px-4 pt-2.5 pb-2 shadow-sm flex flex-col gap-1.5 focus-within:border-mint-emerald transition-colors"
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            className="hidden"
            accept=".pdf,.txt,.md,.json,.js,.jsx,.ts,.tsx,.py,.html,.css,.csv,.tsv,.sql,.env,.log,.xml,.yaml,.yml,.c,.cpp,.h"
          />

          <label htmlFor="chat-input" className="sr-only">
            Message BalaGPT
          </label>
          <textarea
            id="chat-input"
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              isListening
                ? 'Listening...'
                : webSearchEnabled
                ? 'Ask BalaGPT (web search enabled)...'
                : 'Message BalaGPT...'
            }
            className="w-full bg-transparent border-0 py-1 px-1 text-sm text-mint-ink placeholder:text-mint-muted focus:outline-none focus:ring-0 resize-none max-h-40 overflow-y-auto"
          />

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 min-w-0">
              <PersonaSelector
                currentPersona={currentPersona}
                onSelectPersona={setCurrentPersona}
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach file"
                title="Attach file"
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-mint-muted hover:bg-mint-wash hover:text-mint-emerald transition-colors shrink-0"
              >
                <Paperclip size={17} />
              </button>

              <button
                type="button"
                onClick={() => setWebSearchEnabled(!webSearchEnabled)}
                aria-pressed={webSearchEnabled}
                aria-label="Toggle web search"
                title={webSearchEnabled ? 'Web search ON' : 'Enable web search'}
                className={`inline-flex items-center justify-center w-9 h-9 rounded-xl transition-colors shrink-0 ${
                  webSearchEnabled
                    ? 'bg-mint-wash text-mint-emerald border border-mint-emerald/40'
                    : 'text-mint-muted hover:bg-mint-wash hover:text-mint-emerald'
                }`}
              >
                <Globe size={17} />
              </button>

              <button
                type="button"
                onClick={toggleListening}
                aria-label={isListening ? 'Stop voice input' : 'Voice input'}
                title={isListening ? 'Listening... click to stop' : 'Voice input'}
                className={`inline-flex items-center justify-center w-9 h-9 rounded-xl transition-colors shrink-0 ${
                  isListening
                    ? 'bg-mint-danger-bg text-mint-danger'
                    : 'text-mint-muted hover:bg-mint-wash hover:text-mint-emerald'
                }`}
              >
                {isListening ? <MicOff size={17} /> : <Mic size={17} />}
              </button>
            </div>

            {isGenerating ? (
              <button
                type="button"
                onClick={onStop}
                aria-label="Stop generating"
                title="Stop generating (Esc)"
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-mint-ink text-mint-surface hover:opacity-90 transition-opacity shrink-0"
              >
                <Square size={14} className="fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim() && !attachedFile}
                aria-label="Send message"
                className={`inline-flex items-center justify-center w-9 h-9 rounded-xl transition-colors shrink-0 ${
                  input.trim() || attachedFile
                    ? 'bg-mint-emerald hover:bg-mint-emerald-hover text-mint-on-emerald'
                    : 'bg-mint-wash text-mint-muted cursor-not-allowed'
                }`}
              >
                <ArrowUp size={17} />
              </button>
            )}
          </div>
        </form>

        <p className="text-xs text-mint-muted text-center">
          BalaGPT can make mistakes. Verify important info.
        </p>
      </footer>
    </div>
  );
}
