import React, { useState, useEffect, useRef } from 'react';
import {
  Copy,
  Check,
  ThumbsUp,
  RotateCcw,
  Volume2,
  VolumeX,
  ChevronDown,
  ChevronRight,
  ExternalLink
} from 'lucide-react';

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(code);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard write may fail if permission is denied
    }
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-mint-border" style={{ backgroundColor: 'var(--code-bg)' }}>
      <div
        className="flex items-center justify-between px-4 py-2 text-xs border-b border-white/10"
        style={{ backgroundColor: 'var(--code-header)', color: '#CBD5E1' }}
      >
        <span className="font-mono text-[11px] uppercase tracking-wider text-slate-300">
          {language || 'text'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? 'Copied code' : 'Copy code'}
          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
        >
          {copied ? <Check size={13} className="text-mint-ready" /> : <Copy size={13} />}
          <span>{copied ? 'Copied' : 'Copy code'}</span>
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-xs sm:text-[13px] font-mono leading-relaxed" style={{ color: 'var(--code-ink)' }}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatInline(str) {
  let formatted = escapeHtml(str);
  formatted = formatted.replace(
    /`([^`]+)`/g,
    '<code style="background:var(--inline-code-bg);color:var(--inline-code-ink);" class="px-1.5 py-0.5 rounded text-[13px] font-mono">$1</code>'
  );
  formatted = formatted.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer" style="color:var(--link-color);" class="underline underline-offset-2 hover:opacity-80">$1</a>'
  );
  formatted = formatted.replace(
    /&lt;(https?:\/\/[^\s&]+)&gt;/g,
    '<a href="$1" target="_blank" rel="noopener noreferrer" style="color:var(--link-color);" class="underline underline-offset-2 break-all hover:opacity-80">$1</a>'
  );
  formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong class="font-semibold text-mint-ink">$1</strong>');
  formatted = formatted.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?]|$)/g, '$1<em class="italic">$2</em>');
  return formatted;
}

function renderBlocks(text, keyPrefix) {
  const lines = text.split('\n');
  const elements = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      elements.push(<hr key={`${keyPrefix}-hr-${i}`} className="my-4 border-t border-mint-border" />);
      i++;
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const cls =
        level === 1
          ? 'font-display text-lg font-bold text-mint-ink mt-4 mb-2'
          : level === 2
          ? 'font-display text-base font-semibold text-mint-ink mt-3.5 mb-1.5'
          : 'font-display text-sm font-semibold text-mint-ink mt-3 mb-1';
      elements.push(
        <h3
          key={`${keyPrefix}-h-${i}`}
          className={cls}
          dangerouslySetInnerHTML={{ __html: formatInline(headingMatch[2]) }}
        />
      );
      i++;
      continue;
    }

    if (trimmed.startsWith('> ')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2));
        i++;
      }
      elements.push(
        <blockquote
          key={`${keyPrefix}-q-${i}`}
          className="my-3 pl-3.5 pr-3 py-2 border-l-2 border-mint-emerald bg-mint-wash rounded-r-lg text-mint-ink text-sm leading-6"
          dangerouslySetInnerHTML={{ __html: formatInline(quoteLines.join(' ')) }}
        />
      );
      continue;
    }

    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      /^\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1].trim())
    ) {
      const parseRow = (row) =>
        row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
      const headers = parseRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
        rows.push(parseRow(lines[i]));
        i++;
      }
      elements.push(
        <div
          key={`${keyPrefix}-tbl-${i}`}
          className="my-3 overflow-x-auto rounded-xl border border-mint-border bg-mint-surface"
        >
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead className="bg-mint-wash border-b border-mint-border">
              <tr>
                {headers.map((h, hIdx) => (
                  <th
                    key={hIdx}
                    className="px-3.5 py-2.5 font-semibold text-mint-ink whitespace-nowrap"
                    dangerouslySetInnerHTML={{ __html: formatInline(h) }}
                  />
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-mint-border">
              {rows.map((r, rIdx) => (
                <tr key={rIdx} className="hover:bg-mint-wash/50 transition-colors">
                  {r.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className="px-3.5 py-2.5 text-mint-ink align-top"
                      dangerouslySetInnerHTML={{ __html: formatInline(cell) }}
                    />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      elements.push(
        <ul key={`${keyPrefix}-ul-${i}`} className="list-disc pl-5 space-y-1 my-2 text-mint-ink">
          {items.map((item, iIdx) => (
            <li key={iIdx} dangerouslySetInnerHTML={{ __html: formatInline(item) }} />
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      elements.push(
        <ol key={`${keyPrefix}-ol-${i}`} className="list-decimal pl-5 space-y-1 my-2 text-mint-ink">
          {items.map((item, iIdx) => (
            <li key={iIdx} dangerouslySetInnerHTML={{ __html: formatInline(item) }} />
          ))}
        </ol>
      );
      continue;
    }

    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,4}\s+|>\s+|[-*]\s+|\d+\.\s+|-{3,}$|\*{3,}$)/.test(lines[i].trim()) &&
      !(
        lines[i].trim().includes('|') &&
        i + 1 < lines.length &&
        /^\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1].trim())
      )
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    elements.push(
      <p
        key={`${keyPrefix}-p-${i}`}
        className="my-1.5 whitespace-pre-wrap text-mint-ink"
        dangerouslySetInnerHTML={{ __html: formatInline(paraLines.join('\n')) }}
      />
    );
  }

  return elements;
}

function FormattedContent({ text }) {
  const parts = text.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-1.5 text-sm leading-7">
      {parts.map((part, index) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const lines = part.slice(3, -3).trimStart().split('\n');
          const firstLine = lines[0].trim();
          const language = /^[a-zA-Z0-9_+#.-]+$/.test(firstLine) ? firstLine : '';
          const rawCode = language ? lines.slice(1).join('\n') : lines.join('\n');
          const code = rawCode.replace(/\n$/, '');
          return <CodeBlock key={index} language={language} code={code} />;
        }
        return <React.Fragment key={index}>{renderBlocks(part, `blk-${index}`)}</React.Fragment>;
      })}
    </div>
  );
}

export default function MessageItem({ message, isStreaming, canRegenerate, onRegenerate }) {
  const isUser = message.role === 'user';
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [liked, setLiked] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);

  useEffect(() => {
    return () => {
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleCopyMessage = () => {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleSpeak = () => {
    if (!('speechSynthesis' in window)) {
      alert('Text-to-speech is not supported on this browser.');
      return;
    }

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    } else {
      window.speechSynthesis.cancel();
      const cleanText = message.content
        .replace(/```[\s\S]*?```/g, 'Code block omitted.')
        .replace(/[*#`_~]/g, '');

      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    }
  };

  if (isUser) {
    return (
      <div className="msg-enter w-full">
        <div className="rounded-xl bg-mint-wash border border-mint-border px-4 py-3 flex items-start gap-3">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-mint-emerald pt-0.5 shrink-0">
            You
          </span>
          <div className="text-sm text-mint-ink leading-relaxed whitespace-pre-wrap min-w-0 flex-1">
            {message.content}
          </div>
        </div>
      </div>
    );
  }

  return (
    <article className="msg-enter flex items-start gap-3 sm:gap-3.5 w-full">
      <span
        className="w-7 h-7 rounded-lg bg-mint-wash border border-mint-border text-mint-emerald font-display text-xs font-bold flex items-center justify-center shrink-0 mt-1"
        aria-hidden="true"
      >
        B
      </span>

      <div className="flex-1 min-w-0 rounded-xl bg-mint-surface border border-mint-border p-4 sm:p-5">
        <div className="flex items-center justify-between mb-2">
          <span className="font-display text-xs font-semibold text-mint-ink">BalaGPT</span>
          {isStreaming && (
            <span className="font-mono text-[11px] text-mint-emerald">Streaming...</span>
          )}
        </div>

        {Array.isArray(message.sources) && message.sources.length > 0 && (
          <div className="mb-3">
            <button
              type="button"
              onClick={() => setSourcesOpen((prev) => !prev)}
              aria-expanded={sourcesOpen}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-mint-border bg-mint-wash text-xs font-medium text-mint-ink hover:border-mint-emerald transition-colors"
            >
              {sourcesOpen ? (
                <ChevronDown size={13} className="text-mint-muted shrink-0" aria-hidden="true" />
              ) : (
                <ChevronRight size={13} className="text-mint-muted shrink-0" aria-hidden="true" />
              )}
              <span>Sources ({message.sources.length})</span>
            </button>

            {sourcesOpen && (
              <ul className="mt-2 rounded-xl border border-mint-border bg-mint-wash/60 divide-y divide-mint-border">
                {message.sources.map((src, idx) => {
                  const safeUrl =
                    typeof src?.url === 'string' && /^https?:\/\//i.test(src.url) ? src.url : null;
                  return (
                    <li key={safeUrl || idx} className="px-3 py-2 flex flex-col gap-0.5">
                      {safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-mint-emerald hover:underline w-fit max-w-full"
                        >
                          <span className="truncate">{src.title || safeUrl}</span>
                          <ExternalLink size={11} className="shrink-0" aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="text-xs font-medium text-mint-ink truncate">
                          {src?.title || 'Source'}
                        </span>
                      )}
                      {src?.snippet && (
                        <p className="text-xs text-mint-muted leading-relaxed line-clamp-2">
                          {src.snippet}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        <FormattedContent text={message.content} />

        {isStreaming && (
          <span className="inline-block w-2 h-4 ml-1 bg-mint-emerald align-middle rounded-sm" />
        )}

        {!isStreaming && message.content && (
          <div className="mt-3 pt-2.5 border-t border-mint-border flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyMessage}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs text-mint-muted hover:text-mint-ink hover:bg-mint-wash transition-colors"
              title="Copy response"
            >
              {copied ? <Check size={13} className="text-mint-emerald" /> : <Copy size={13} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            <button
              type="button"
              onClick={() => setLiked(!liked)}
              aria-pressed={liked}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-colors ${
                liked
                  ? 'text-mint-emerald bg-mint-wash font-medium'
                  : 'text-mint-muted hover:text-mint-ink hover:bg-mint-wash'
              }`}
              title="Helpful response"
            >
              <ThumbsUp size={13} />
              <span>{liked ? 'Liked' : 'Helpful'}</span>
            </button>

            {canRegenerate && onRegenerate && (
              <button
                type="button"
                onClick={onRegenerate}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs text-mint-muted hover:text-mint-ink hover:bg-mint-wash transition-colors"
                title="Regenerate response"
              >
                <RotateCcw size={13} />
                <span>Regenerate</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleSpeak}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-colors ${
                isSpeaking
                  ? 'text-mint-emerald bg-mint-wash font-medium'
                  : 'text-mint-muted hover:text-mint-ink hover:bg-mint-wash'
              }`}
              title={isSpeaking ? 'Stop speaking' : 'Read aloud'}
            >
              {isSpeaking ? <VolumeX size={13} /> : <Volume2 size={13} />}
              <span>{isSpeaking ? 'Stop' : 'Read aloud'}</span>
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
