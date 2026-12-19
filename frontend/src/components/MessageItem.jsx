import React, { useState, useEffect } from 'react';
import { Copy, Check, Bot, User, Volume2, VolumeX } from 'lucide-react';

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-3 rounded-md overflow-hidden bg-black/80 border border-gray-800">
      <div className="flex items-center justify-between px-4 py-1.5 bg-[#2d2d2d] text-xs text-gray-300">
        <span className="font-mono">{language || 'text'}</span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 hover:text-white transition-colors"
        >
          {copied ? <Check size={14} className="text-green-400" /> : <Copy size={14} />}
          <span>{copied ? 'Copied!' : 'Copy code'}</span>
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-sm text-gray-100 font-mono leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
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

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      elements.push(<hr key={`${keyPrefix}-hr-${i}`} className="my-4 border-t border-[#263142]" />);
      i++;
      continue;
    }

    // Headings (#, ##, ###, ####)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const cls = level === 1
        ? 'text-lg font-bold text-white mt-5 mb-2'
        : level === 2
        ? 'text-base font-bold text-white mt-4 mb-2'
        : 'text-sm font-semibold text-gray-100 mt-3 mb-1.5';
      elements.push(
        <h3 key={`${keyPrefix}-h-${i}`} className={cls} dangerouslySetInnerHTML={{ __html: formatInline(headingMatch[2]) }} />
      );
      i++;
      continue;
    }

    // Blockquote (> ...)
    if (trimmed.startsWith('> ')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2));
        i++;
      }
      elements.push(
        <blockquote
          key={`${keyPrefix}-q-${i}`}
          className="my-3 pl-3.5 pr-3 py-2 border-l-2 border-[#177354] bg-[#161B26] rounded-r-lg text-gray-300 text-sm leading-6"
          dangerouslySetInnerHTML={{ __html: formatInline(quoteLines.join(' ')) }}
        />
      );
      continue;
    }

    // Markdown table (| a | b | followed by | --- | --- |)
    if (trimmed.includes('|') && i + 1 < lines.length && /^\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1].trim())) {
      const parseRow = (row) =>
        row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
      const headers = parseRow(line);
      i += 2; // skip header + separator
      const rows = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
        rows.push(parseRow(lines[i]));
        i++;
      }
      elements.push(
        <div key={`${keyPrefix}-tbl-${i}`} className="my-3 overflow-x-auto rounded-xl border border-[#263142] bg-[#0F0F18]">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead className="bg-[#161B26] border-b border-[#263142]">
              <tr>
                {headers.map((h, hIdx) => (
                  <th key={hIdx} className="px-3.5 py-2.5 font-semibold text-white whitespace-nowrap" dangerouslySetInnerHTML={{ __html: formatInline(h) }} />
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#263142]/70">
              {rows.map((r, rIdx) => (
                <tr key={rIdx} className="hover:bg-[#161B26]/60">
                  {r.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3.5 py-2.5 text-gray-200 align-top" dangerouslySetInnerHTML={{ __html: formatInline(cell) }} />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      elements.push(
        <ul key={`${keyPrefix}-ul-${i}`} className="list-disc pl-6 space-y-1 my-2 text-gray-200">
          {items.map((item, iIdx) => (
            <li key={iIdx} dangerouslySetInnerHTML={{ __html: formatInline(item) }} />
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      elements.push(
        <ol key={`${keyPrefix}-ol-${i}`} className="list-decimal pl-6 space-y-1 my-2 text-gray-200">
          {items.map((item, iIdx) => (
            <li key={iIdx} dangerouslySetInnerHTML={{ __html: formatInline(item) }} />
          ))}
        </ol>
      );
      continue;
    }

    // Regular paragraph (group consecutive plain lines)
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,4}\s+|>\s+|[-*]\s+|\d+\.\s+|-{3,}$|\*{3,}$)/.test(lines[i].trim()) &&
      !(lines[i].trim().includes('|') && i + 1 < lines.length && /^\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1].trim()))
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    elements.push(
      <p key={`${keyPrefix}-p-${i}`} className="my-1.5 whitespace-pre-wrap text-gray-200" dangerouslySetInnerHTML={{ __html: formatInline(paraLines.join('\n')) }} />
    );
  }

  return elements;
}

function FormattedContent({ text }) {
  const parts = text.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2 text-[15px] leading-7">
      {parts.map((part, index) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const lines = part.slice(3, -3).trimStart().split('\n');
          const firstLine = lines[0].trim();
          const language = /^[a-zA-Z0-9_-]+$/.test(firstLine) ? firstLine : '';
          const code = language ? lines.slice(1).join('\n') : lines.join('\n');
          return <CodeBlock key={index} language={language} code={code} />;
        }

        return <React.Fragment key={index}>{renderBlocks(part, `blk-${index}`)}</React.Fragment>;
      })}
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
  // Inline code first so we don't accidentally format inside backticks
  formatted = formatted.replace(/`([^`]+)`/g, '<code class="bg-[#1F2735] px-1.5 py-0.5 rounded text-[13px] font-mono text-gray-200">$1</code>');
  // Markdown links [label](https://...)
  formatted = formatted.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-[#5eead4] hover:underline">$1</a>');
  // Autolinks <https://...>
  formatted = formatted.replace(/&lt;(https?:\/\/[^\s&]+)&gt;/g, '<a href="$1" target="_blank" rel="noopener noreferrer" class="text-[#5eead4] hover:underline break-all">$1</a>');
  // Bold and italic
  formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong class="font-semibold text-white">$1</strong>');
  formatted = formatted.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?]|$)/g, '$1<em class="italic text-gray-300">$2</em>');
  return formatted;
}

export default function MessageItem({ message, isStreaming }) {
  const isUser = message.role === 'user';
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // Reset speech state on unmount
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
      window.speechSynthesis.cancel(); // Stop any other speech
      // Clean markdown symbols for cleaner speech
      const cleanText = message.content
        .replace(/```[\s\S]*?```/g, 'Code block omitted.')
        .replace(/[*#`_~]/g, '');

      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;

      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    }
  };

  return (
    <div className={`msg-enter py-6 px-4 md:px-6 w-full ${isUser ? '' : 'bg-gpt-bubble/40 border-y border-white/5'}`}>
      <div className="max-w-3xl mx-auto flex gap-3 sm:gap-4 md:gap-6 items-start">
        {/* Avatar */}
        <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center shrink-0 ${
          isUser ? 'bg-[#243142] text-[#E5DCBD]' : 'bg-gpt-green text-white'
        }`}>
          {isUser ? <User size={16} /> : <Bot size={16} />}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden min-w-0">
          <div className="font-semibold text-xs text-gray-400 mb-1">
            {isUser ? 'You' : 'BalaGPT'}
          </div>

          <FormattedContent text={message.content} />

          {isStreaming && (
            <span className="inline-block w-2 h-4 ml-1 bg-gray-200 align-middle" />
          )}

          {/* Action buttons (Copy & Read Aloud) */}
          {!isStreaming && !isUser && message.content && (
            <div className="mt-3 flex items-center gap-2 pt-1 border-t border-white/5">
              <button
                onClick={toggleSpeak}
                className={`flex items-center gap-1.5 px-2 py-1 rounded text-xs transition-colors ${
                  isSpeaking ? 'text-[#177354] bg-[#177354]/10 font-medium' : 'text-gray-400 hover:text-white'
                }`}
                title={isSpeaking ? 'Stop speaking' : 'Read aloud'}
              >
                {isSpeaking ? <VolumeX size={14} /> : <Volume2 size={14} />}
                <span>{isSpeaking ? 'Stop' : 'Read Aloud'}</span>
              </button>

              <button
                onClick={handleCopyMessage}
                className="flex items-center gap-1.5 px-2 py-1 rounded text-xs text-gray-400 hover:text-white transition-colors"
                title="Copy entire response"
              >
                {copied ? <Check size={14} className="text-green-400" /> : <Copy size={14} />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
