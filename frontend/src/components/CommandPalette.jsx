import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  Plus,
  MessageSquare,
  Cpu,
  Palette,
  LayoutGrid,
  Shield,
  X,
  CornerDownLeft
} from 'lucide-react';
import { THEMES } from './ThemeSwitcher.jsx';

export default function CommandPalette({
  isOpen,
  onClose,
  conversations,
  models,
  selectedModel,
  theme,
  onNewChat,
  onSelectConversation,
  onNavigate,
  onSelectModel,
  onChangeTheme,
  isDemo = false
}) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [isOpen]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [
      {
        id: 'act-new',
        group: 'Actions',
        label: 'New Chat',
        hint: 'Start fresh',
        icon: Plus,
        run: () => onNewChat()
      },
      {
        id: 'act-templates',
        group: 'Actions',
        label: 'Open Prompt Templates',
        hint: 'View',
        icon: LayoutGrid,
        run: () => onNavigate('templates')
      },
      ...(!isDemo
        ? [
            {
              id: 'act-admin',
              group: 'Actions',
              label: 'Open Admin & Devices',
              hint: 'Settings',
              icon: Shield,
              run: () => onNavigate('admin')
            }
          ]
        : []),
      ...(conversations || []).slice(0, 6).map((c) => ({
        id: `conv-${c.id}`,
        group: 'Recent Chats',
        label: c.title || 'Untitled Chat',
        hint: 'Jump',
        icon: MessageSquare,
        run: () => onSelectConversation(c.id)
      })),
      ...(models || []).map((m) => ({
        id: `model-${m.id}`,
        group: 'Switch Model',
        label: m.name || m.id,
        hint: m.id === selectedModel ? 'Active' : 'Use',
        icon: Cpu,
        run: () => onSelectModel(m.id)
      })),
      ...THEMES.map((t) => ({
        id: `theme-${t.id}`,
        group: 'Theme',
        label: `${t.label} Theme`,
        hint: t.id === theme ? 'Active' : 'Switch',
        icon: Palette,
        run: () => onChangeTheme(t.id)
      }))
    ];

    if (!q) return list;
    return list.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        item.hint.toLowerCase().includes(q)
    );
  }, [query, conversations, models, selectedModel, theme, onNewChat, onSelectConversation, onNavigate, onSelectModel, onChangeTheme]);

  useEffect(() => {
    if (activeIndex >= items.length) {
      setActiveIndex(0);
    }
  }, [items.length, activeIndex]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
      } else if (e.key === 'Enter' && items[activeIndex]) {
        e.preventDefault();
        items[activeIndex].run();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, items, activeIndex, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="theme-glass w-full max-w-lg rounded-2xl bg-mint-surface border border-mint-border shadow-lg overflow-hidden flex flex-col"
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-mint-border">
          <Search size={16} className="text-mint-muted shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Type a command, chat, model, or theme..."
            className="flex-1 bg-transparent text-sm text-mint-ink placeholder:text-mint-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 rounded-lg text-mint-muted hover:text-mint-ink hover:bg-mint-wash transition-colors"
          >
            <X size={15} />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 flex flex-col gap-0.5">
          {items.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-mint-muted">
              No matching commands or chats.
            </div>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    item.run();
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left text-xs transition-colors ${
                    isSelected
                      ? 'bg-mint-wash text-mint-ink'
                      : 'text-mint-muted hover:bg-mint-wash/60 hover:text-mint-ink'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      size={14}
                      className={isSelected ? 'text-mint-emerald shrink-0' : 'text-mint-muted shrink-0'}
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium text-mint-ink">{item.label}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[10px] text-mint-muted">{item.group}</span>
                    <span
                      className={`font-mono text-[10px] px-1.5 py-0.5 rounded border ${
                        item.hint === 'Active'
                          ? 'border-mint-emerald/40 text-mint-emerald bg-mint-surface'
                          : 'border-mint-border text-mint-muted'
                      }`}
                    >
                      {item.hint}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-mint-border bg-mint-wash/50 flex items-center justify-between text-[11px] font-mono text-mint-muted">
          <span>↑↓ Navigate</span>
          <span className="inline-flex items-center gap-1">
            <CornerDownLeft size={11} aria-hidden="true" /> Run · Esc Close
          </span>
        </div>
      </div>
    </div>
  );
}
